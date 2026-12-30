import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger, UseGuards, Inject, forwardRef } from '@nestjs/common';
import { MonitoringService } from '../monitoring/monitoring.service';
import { randomUUID } from 'crypto';
import { AccessService } from '../access/access.service';
import { SessionUser } from '../auth/session.service';
import { SocketData, WsJwtGuard } from '../auth/ws-jwt.guard';
import { corsOrigin } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling']
})
export class TelemedicineGateway implements OnGatewayConnection, OnGatewayDisconnect {
  public static instance: TelemedicineGateway | null = null;

  @WebSocketServer()
  server: Server;

  private connectedUsers: Map<string, string> = new Map(); // socketId -> roomId (for WebRTC)
  private userToSocket: Map<string, string> = new Map(); // userId -> socketId
  private socketToUser: Map<string, string> = new Map(); // socketId -> userId
  private userRoles: Map<string, string> = new Map(); // userId -> role
  private busyDoctors: Set<string> = new Set(); // doctorUserId -> boolean busy status
  private roomDoctorMap: Map<string, string> = new Map(); // roomId -> doctorUserId
  private roomMembers: Map<string, Set<string>> = new Map(); // roomId -> the two user ids
  private pendingCalls: Map<
    string,
    { doctorUserId: string; patientUserId: string; roomId?: string }
  > = new Map(); // caller's socketId -> the call
  private readonly logger = new Logger(TelemedicineGateway.name);

  constructor(
    @Inject(forwardRef(() => MonitoringService))
    private readonly monitoringService: MonitoringService,
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {
    TelemedicineGateway.instance = this;
  }

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  getOnlineDoctorIds(): string[] {
    const doctorIds: string[] = [];
    for (const [userId, role] of this.userRoles.entries()) {
      if (role === 'DOCTOR' && this.userToSocket.has(userId)) {
        doctorIds.push(userId);
      }
    }
    return doctorIds;
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
    // A patient who moves on to the call page reconnects on a new socket, so
    // only a call that nobody has answered yet is dropped here.
    this.handleCancelCall(client);
    const userId = this.socketToUser.get(client.id);
    const roomId = this.connectedUsers.get(client.id);

    if (userId) {
      const role = this.userRoles.get(userId);
      if (role === 'DOCTOR') {
        this.server.emit('doctor-offline', userId);
        this.busyDoctors.delete(userId);
        console.log(`Doctor ${userId} is offline`);
      }
      
      // If user was in a room, find the doctor and clear busy status
      if (roomId) {
        const doctorIdForRoom = this.roomDoctorMap.get(roomId);
        if (doctorIdForRoom) {
          this.busyDoctors.delete(doctorIdForRoom);
          this.server.emit('doctor-available', doctorIdForRoom);
          this.roomDoctorMap.delete(roomId);
          console.log(`Cleanup: Doctor ${doctorIdForRoom} is now available after disconnect in room ${roomId}`);
        }
      }

      this.userToSocket.delete(userId);
      this.socketToUser.delete(client.id);
      this.userRoles.delete(userId);
    }

    if (roomId) {
      if (this.server) {
        this.server.to(roomId).emit('user-disconnected', client.id);
      }
      this.connectedUsers.delete(client.id);
    }
  }

  private userOf(client: Socket): SessionUser {
    return (client.data as SocketData).user!; // Set by WsJwtGuard.
  }

  @SubscribeMessage('register')
  @UseGuards(WsJwtGuard)
  async handleRegister(@ConnectedSocket() client: Socket) {
    const { id: userId, role } = this.userOf(client);
    this.userToSocket.set(userId, client.id);
    this.socketToUser.set(client.id, userId);
    this.userRoles.set(userId, role);
    await client.join(userId);
    if (role === 'DOCTOR') this.server.emit('doctor-online', userId);
  }

  @SubscribeMessage('call-user')
  @UseGuards(WsJwtGuard)
  async handleCallUser(
    @MessageBody() payload: { doctorId: string; roomId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const caller = this.userOf(client);
    const doctorUserId = String(payload?.doctorId ?? '');
    const fail = (reason: string, message: string) =>
      client.emit('call-failed', { reason, message });

    // The name shown to the doctor comes from the account, not the caller.
    const [patient, doctor] = await Promise.all([
      this.prisma.patientProfile.findUnique({ where: { userId: caller.id } }),
      this.prisma.doctorProfile.findUnique({ where: { userId: doctorUserId } }),
    ]);
    if (!patient || !doctor) {
      return void fail('INVALID', 'This call cannot be placed.');
    }
    if (!doctor.isVerified) {
      return void fail('UNVERIFIED', 'This doctor is still being verified.');
    }
    if (this.busyDoctors.has(doctorUserId)) {
      return void fail(
        'BUSY',
        'Doctor is currently in another consultation.',
      );
    }
    if (!this.userToSocket.has(doctorUserId)) {
      return void fail('OFFLINE', 'Doctor is currently offline.');
    }

    const roomId =
      payload.roomId && (await this.mayJoin(caller.id, payload.roomId))
        ? payload.roomId
        : undefined;
    this.pendingCalls.set(client.id, {
      doctorUserId,
      patientUserId: caller.id,
      roomId,
    });
    this.server.to(doctorUserId).emit('incoming-call', {
      patientId: caller.id,
      patientName: `${patient.firstName} ${patient.lastName}`.trim(),
      callerSocketId: client.id,
      roomId,
    });
  }

  @SubscribeMessage('cancel-call')
  @UseGuards(WsJwtGuard)
  handleCancelCall(@ConnectedSocket() client: Socket) {
    const call = this.pendingCalls.get(client.id);
    if (!call) return;
    this.pendingCalls.delete(client.id);
    this.server
      .to(call.doctorUserId)
      .emit('call-cancelled', { callerSocketId: client.id });
  }

  /** The waiting call, if it was placed to this doctor. */
  private takeCall(client: Socket, callerSocketId: unknown) {
    const key = String(callerSocketId ?? '');
    const call = this.pendingCalls.get(key);
    if (call?.doctorUserId !== this.userOf(client).id) return undefined;
    this.pendingCalls.delete(key);
    return call;
  }

  @SubscribeMessage('accept-call')
  @UseGuards(WsJwtGuard)
  async handleAcceptCall(
    @MessageBody() payload: { callerSocketId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const call = this.takeCall(client, payload?.callerSocketId);
    if (!call) return;
    const { doctorUserId, patientUserId } = call;
    const roomId = call.roomId ?? randomUUID();

    this.roomMembers.set(roomId, new Set([doctorUserId, patientUserId]));
    this.roomDoctorMap.set(roomId, doctorUserId);
    this.busyDoctors.add(doctorUserId);
    this.server.emit('doctor-busy', doctorUserId);

    let patientName = 'Patient';
    let doctorName = 'Doctor';
    try {
      await this.monitoringService.createAssignment(patientUserId, doctorUserId);
      const [patient, doctor] = await Promise.all([
        this.prisma.patientProfile.findUniqueOrThrow({
          where: { userId: patientUserId },
        }),
        this.prisma.doctorProfile.findUniqueOrThrow({
          where: { userId: doctorUserId },
        }),
      ]);
      patientName = `${patient.firstName} ${patient.lastName}`.trim();
      doctorName = `${doctor.firstName} ${doctor.lastName}`.trim();
      await this.linkConsultation(patient.id, doctor.id, roomId);
    } catch (err) {
      this.logger.error('Could not link the call to a consultation', err);
    }

    const details = {
      roomId,
      doctorId: doctorUserId,
      doctorName,
      patientId: patientUserId,
      patientName,
    };
    this.server.to(payload.callerSocketId).emit('call-accepted', details);
    client.emit('call-accepted', details);
  }

  /** Notes and prescriptions need a consultation that holds the room id. */
  private async linkConsultation(
    patientId: string,
    doctorId: string,
    roomId: string,
  ) {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const existing =
      (await this.prisma.consultation.findFirst({
        where: {
          patientId,
          doctorId,
          OR: [{ id: roomId }, { videoRoomId: roomId }],
        },
      })) ??
      (await this.prisma.consultation.findFirst({
        where: {
          patientId,
          doctorId,
          createdAt: { gte: twoHoursAgo },
          status: { notIn: ['CANCELLED', 'REJECTED', 'COMPLETED'] },
        },
      }));
    if (!existing) {
      await this.prisma.consultation.create({
        data: {
          patientId,
          doctorId,
          status: 'ACCEPTED',
          scheduledFor: new Date(),
          videoRoomId: roomId,
        },
      });
    } else if (existing.id !== roomId && existing.videoRoomId !== roomId) {
      await this.prisma.consultation.update({
        where: { id: existing.id },
        data: { videoRoomId: roomId },
      });
    }
  }

  @SubscribeMessage('end-call')
  @UseGuards(WsJwtGuard)
  async handleEndCall(
    @MessageBody() payload: { roomId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const roomId = payload?.roomId;
    if (!roomId || this.connectedUsers.get(client.id) !== roomId) return;

    const doctorUserId = this.roomDoctorMap.get(roomId);
    if (!doctorUserId) return;
    this.busyDoctors.delete(doctorUserId);
    this.roomDoctorMap.delete(roomId);
    this.roomMembers.delete(roomId);
    this.server.emit('doctor-available', doctorUserId);

    await this.prisma.consultation.updateMany({
      where: {
        videoRoomId: roomId,
        status: { notIn: ['CANCELLED', 'COMPLETED'] },
      },
      data: { status: 'COMPLETED' },
    });
    this.broadcast('consultation-updated', {
      type: 'CONSULTATION',
      reason: 'completed',
      updatedAt: new Date().toISOString(),
    });
  }

  @SubscribeMessage('reject-call')
  @UseGuards(WsJwtGuard)
  handleRejectCall(
    @MessageBody() payload: { callerSocketId: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (this.takeCall(client, payload?.callerSocketId)) {
      this.server.to(payload.callerSocketId).emit('call-rejected');
    }
  }

  private async mayJoin(userId: string, roomId: string) {
    if (this.roomMembers.get(roomId)?.has(userId)) return true;
    return Boolean(await this.access.findOwnConsultation(userId, roomId));
  }

  @SubscribeMessage('join-room')
  @UseGuards(WsJwtGuard)
  async handleJoinRoom(
    @MessageBody() roomId: string,
    @ConnectedSocket() client: Socket,
  ) {
    if (
      typeof roomId !== 'string' ||
      !(await this.mayJoin(this.userOf(client).id, roomId))
    ) {
      client.emit('call-failed', {
        reason: 'FORBIDDEN',
        message: 'You are not part of this consultation.',
      });
      return;
    }
    await client.join(roomId);
    this.connectedUsers.set(client.id, roomId);
    client.to(roomId).emit('user-connected', client.id);
  }

  /** Passes connection details on, only inside the room the sender joined. */
  private relay(client: Socket, roomId: string, event: string, data: object) {
    if (roomId && this.connectedUsers.get(client.id) === roomId) {
      client.to(roomId).emit(event, { userId: client.id, ...data });
    }
  }

  @SubscribeMessage('offer')
  @UseGuards(WsJwtGuard)
  handleOffer(
    @MessageBody() payload: { offer: unknown; roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    this.relay(client, payload?.roomId, 'offer', { offer: payload?.offer });
  }

  @SubscribeMessage('answer')
  @UseGuards(WsJwtGuard)
  handleAnswer(
    @MessageBody() payload: { answer: unknown; roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    this.relay(client, payload?.roomId, 'answer', { answer: payload?.answer });
  }

  @SubscribeMessage('ice-candidate')
  @UseGuards(WsJwtGuard)
  handleIceCandidate(
    @MessageBody() payload: { candidate: unknown; roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    this.relay(client, payload?.roomId, 'ice-candidate', {
      candidate: payload?.candidate,
    });
  }

  notifyDoctorOfMetricUpdate(doctorUserId: string, data: { patientName: string; type: string }) {
    const socketId = this.userToSocket.get(doctorUserId);
    if (socketId) {
      if (this.server) {
        this.server.to(doctorUserId).emit('patient-update', data);
        console.log(`Real-time update sent to Doctor ${doctorUserId} for patient ${data.patientName}`);
      } else {
        console.warn(`Cannot emit metric update to doctor ${doctorUserId} because server is undefined.`);
      }
    }
  }

  emitToUser(userId: string, event: string, data: any) {
    const socketId = this.userToSocket.get(userId);
    if (socketId) {
      if (this.server) {
        this.server.to(userId).emit(event, data);
        console.log(`Emitted ${event} to user ${userId}`);
      } else {
        console.warn(`Cannot emit event ${event} to user ${userId} because server is undefined.`);
      }
    }
  }

  broadcast(event: string, data: any) {
    if (this.server) {
      this.server.emit(event, data);
      console.log(`Broadcasted ${event}`);
    } else {
      console.warn(`Cannot broadcast event ${event} because server is undefined.`);
    }
  }
}
