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
import { Injectable, UseGuards, Inject, forwardRef } from '@nestjs/common';
import { MonitoringService } from '../monitoring/monitoring.service';
import { WsJwtGuard } from '../auth/ws-jwt.guard';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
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

  constructor(
    @Inject(forwardRef(() => MonitoringService))
    private readonly monitoringService: MonitoringService,
    private readonly prisma: PrismaService,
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

  @SubscribeMessage('register')
  @UseGuards(WsJwtGuard)
  handleRegister(
    @MessageBody() payload: { userId: string; role: string },
    @ConnectedSocket() client: Socket,
  ) {
    const authUser = client.data?.user;
    const userId = authUser?.userId || authUser?.id || payload.userId;
    const role = authUser?.role || payload.role;
    if (userId) {
      this.userToSocket.set(userId, client.id);
      this.socketToUser.set(client.id, userId);
      this.userRoles.set(userId, role);
      client.join(userId);
      
      if (role === 'DOCTOR') {
        if (this.server) {
          this.server.emit('doctor-online', userId);
        }
        console.log(`Doctor ${userId} is online`);
      }
      
      console.log(`User ${userId} (${role}) registered with socket ${client.id}`);
    }
  }

  @SubscribeMessage('request-online-doctors')
  handleRequestOnline() {
    const onlineDoctorIds = [];
    for (const [userId, socketId] of this.userToSocket.entries()) {
      // This is a simple heuristic; in a real app, we'd check roles in the DB or session
      // For now, we'll assume the frontend informs us of the role during register
      // We'll trust the registration for this UX enhancement
    }
    // Optimization: The frontend will maintain its own list based on broadcasts
  }

  @SubscribeMessage('call-user')
  @UseGuards(WsJwtGuard)
  handleCallUser(
    @MessageBody() payload: { doctorId: string; patientId: string; patientName: string; roomId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const doctorSocketId = this.userToSocket.get(payload.doctorId);
    
    if (this.busyDoctors.has(payload.doctorId)) {
        client.emit('call-failed', { reason: 'BUSY', message: 'Doctor is currently in another consultation.' });
        return;
    }

    if (doctorSocketId) {
       // Ring the doctor
       this.server.to(payload.doctorId).emit('incoming-call', {
         patientId: payload.patientId,
         patientName: payload.patientName,
         callerSocketId: client.id,
         roomId: payload.roomId
       });
       console.log(`Sending incoming call to Doctor ${payload.doctorId} (custom room: ${payload.roomId || 'none'})`);
     } else {
        // Doctor is offline
        client.emit('call-failed', { reason: 'OFFLINE', message: 'Doctor is currently offline.' });
     }
  }

  @SubscribeMessage('cancel-call')
  @UseGuards(WsJwtGuard)
  handleCancelCall(
    @MessageBody() payload: { doctorId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const doctorSocketId = this.userToSocket.get(payload.doctorId);
    if (doctorSocketId) {
      this.server.to(payload.doctorId).emit('call-cancelled', { callerSocketId: client.id });
      console.log(`Call cancelled by caller. Notified Doctor ${payload.doctorId}`);
    }
  }

  @SubscribeMessage('accept-call')
  @UseGuards(WsJwtGuard)
  async handleAcceptCall(
    @MessageBody() payload: { callerSocketId: string; roomId?: string },
    @ConnectedSocket() client: Socket,
  ) {
     const roomId = payload.roomId || `room_${Math.random().toString(36).substr(2, 9)}`;
     
     // Automated Monitoring Assignment
     const doctorId = this.socketToUser.get(client.id);
     const patientId = this.socketToUser.get(payload.callerSocketId);
     
     let patientName = 'Patient';
     let doctorName = 'Doctor';

     if (doctorId && patientId) {
        console.log(`Auto-assigning Patient ${patientId} to Doctor ${doctorId}`);
        this.busyDoctors.add(doctorId);
        this.server.emit('doctor-busy', doctorId);

        await this.monitoringService.createAssignment(patientId, doctorId).catch(err => {
          console.error('Failed to auto-assign for monitoring:', err);
        });

        // Upsert consultation in DB so that notes/prescriptions can be linked
        try {
          const patientProfile = await this.prisma.patientProfile.findUnique({ where: { userId: patientId } });
          const doctorProfile = await this.prisma.doctorProfile.findUnique({ where: { userId: doctorId } });
          if (patientProfile && doctorProfile) {
            patientName = `${patientProfile.firstName} ${patientProfile.lastName}`.trim();
            doctorName = `${doctorProfile.firstName} ${doctorProfile.lastName}`.trim();

            // Find if there is an existing accepted/pending consultation for these two in the last 2 hours
            const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
            let consultation = await this.prisma.consultation.findFirst({
              where: {
                patientId: patientProfile.id,
                doctorId: doctorProfile.id,
                createdAt: { gte: twoHoursAgo }
              }
            });

            if (consultation) {
              // Update the videoRoomId on the existing consultation
              await this.prisma.consultation.update({
                where: { id: consultation.id },
                data: { videoRoomId: roomId }
              });
              console.log(`Updated existing consultation ${consultation.id} with videoRoomId ${roomId}`);
            } else {
              // Create a new consultation record
              consultation = await this.prisma.consultation.create({
                data: {
                  patientId: patientProfile.id,
                  doctorId: doctorProfile.id,
                  status: 'ACCEPTED',
                  scheduledFor: new Date(),
                  videoRoomId: roomId
                }
              });
              console.log(`Created new consultation ${consultation.id} in DB with videoRoomId ${roomId}`);
            }
          }
        } catch (dbErr) {
          console.error('Failed to create/link consultation in DB:', dbErr);
        }
     }
     if (doctorId) {
      this.roomDoctorMap.set(roomId, doctorId);
     }

     // Tell the patient to join the new room
     this.server.to(payload.callerSocketId).emit('call-accepted', { roomId, doctorId, doctorName, patientId, patientName });
     // Tell the doctor to join the new room
     client.emit('call-accepted', { roomId, doctorId, doctorName, patientId, patientName });
     
     console.log(`Call accepted. Using room ${roomId}`);
  }

  @SubscribeMessage('end-call')
  @UseGuards(WsJwtGuard)
  async handleEndCall(
    @MessageBody() payload: { roomId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const userId = this.socketToUser.get(client.id);
    if (payload?.roomId) {
      const doctorIdForRoom = this.roomDoctorMap.get(payload.roomId);
      if (doctorIdForRoom) {
        this.busyDoctors.delete(doctorIdForRoom);
        this.server.emit('doctor-available', doctorIdForRoom);
        this.roomDoctorMap.delete(payload.roomId);
        console.log(`Room ${payload.roomId} ended. Doctor ${doctorIdForRoom} is now available`);
        
        try {
          await this.prisma.consultation.updateMany({
            where: { videoRoomId: payload.roomId, status: { notIn: ['CANCELLED', 'COMPLETED'] } },
            data: { status: 'COMPLETED' },
          });
          this.broadcast('consultation-updated', {
            type: 'CONSULTATION',
            reason: 'completed',
            updatedAt: new Date().toISOString(),
          });
        } catch (err) {
          console.error('Failed to update consultation to COMPLETED:', err);
        }
        return;
      }
    }
    if (userId) {
      this.busyDoctors.delete(userId);
      this.server.emit('doctor-available', userId);
      console.log(`User ${userId} ended call and is now available`);
    }
  }

  @SubscribeMessage('reject-call')
  @UseGuards(WsJwtGuard)
  handleRejectCall(
    @MessageBody() payload: { callerSocketId: string },
    @ConnectedSocket() client: Socket,
  ) {
     this.server.to(payload.callerSocketId).emit('call-rejected');
  }

  @SubscribeMessage('join-room')
  @UseGuards(WsJwtGuard)
  handleJoinRoom(
    @MessageBody() roomId: string,
    @ConnectedSocket() client: Socket,
  ) {
    client.join(roomId);
    this.connectedUsers.set(client.id, roomId);
    // Notify other users in the room
    client.to(roomId).emit('user-connected', client.id);
    console.log(`Socket ${client.id} joined room ${roomId}`);
  }

  @SubscribeMessage('offer')
  @UseGuards(WsJwtGuard)
  handleOffer(
    @MessageBody() payload: { offer: any; roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    // Send the offer to everyone in the room except the sender
    client.to(payload.roomId).emit('offer', { userId: client.id, offer: payload.offer });
  }

  @SubscribeMessage('answer')
  @UseGuards(WsJwtGuard)
  handleAnswer(
    @MessageBody() payload: { answer: any; roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.to(payload.roomId).emit('answer', { userId: client.id, answer: payload.answer });
  }

  @SubscribeMessage('ice-candidate')
  @UseGuards(WsJwtGuard)
  handleIceCandidate(
    @MessageBody() payload: { candidate: any; roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.to(payload.roomId).emit('ice-candidate', { userId: client.id, candidate: payload.candidate });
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

  broadcastToDoctors(event: string, data: any) {
    // In a real app, we'd use a 'doctors' room.
    // For now, we'll emit to everyone and let the frontend filter, 
    // OR just emit to the entire server if we know only doctors are listening to this event.
    if (this.server) {
      this.server.emit(event, data);
      console.log(`Broadcasted ${event} to all users (Demo Mode)`);
    } else {
      console.warn(`Cannot broadcast event ${event} to doctors because server is undefined.`);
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
