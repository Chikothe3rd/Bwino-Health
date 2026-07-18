import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({ cors: { origin: '*' }, namespace: 'notifications' })
@Injectable()
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private userSockets = new Map<string, string>(); // userId -> socketId

  constructor(private prisma: PrismaService) {}

  async handleConnection(client: Socket) {
    const userId = client.handshake.query.userId as string;
    if (userId) {
      this.userSockets.set(userId, client.id);
      
      // Track presence
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (user?.role === 'DOCTOR' && this.server) {
        this.server.emit('doctor-online', userId);
      }
      
      console.log(`Notification socket connected: User ${userId} on ${client.id}`);
    }
  }

  async handleDisconnect(client: Socket) {
    for (const [userId, socketId] of this.userSockets.entries()) {
      if (socketId === client.id) {
        this.userSockets.delete(userId);
        
        // Track presence
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (user?.role === 'DOCTOR' && this.server) {
          this.server.emit('doctor-offline', userId);
        }
        
        console.log(`Notification socket disconnected: User ${userId}`);
        break;
      }
    }
  }

  getOnlineDoctorIds(): string[] {
    const onlineIds: string[] = [];
    // This is inefficient but okay for now. 
    // A better way would be to store role in the map too.
    return Array.from(this.userSockets.keys());
  }

  @SubscribeMessage('join-notifications')
  handleJoin(@MessageBody() userId: string, @ConnectedSocket() client: Socket) {
    this.userSockets.set(userId, client.id);
    return { status: 'ok' };
  }

  async sendNotification(userId: string, title: string, message: string, type: string = 'GENERAL') {
    // 1. Save to DB
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        title,
        message,
        type,
      },
    });

    // 2. Emit real-time if user is online
    const socketId = this.userSockets.get(userId);
    if (socketId && this.server) {
      this.server.to(socketId).emit('new-notification', notification);
    }

    return notification;
  }
}
