import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly gateway: NotificationsGateway,
    private prisma: PrismaService
  ) {}

  async send(userId: string, title: string, message: string, type: string = 'GENERAL') {
    // 1. Save to DB
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        title,
        message,
        type,
      },
    });

    // 2. Emit real-time using root socket (TelemedicineGateway) if available
    if (TelemedicineGateway.instance) {
      TelemedicineGateway.instance.emitToUser(userId, 'notification', notification);
    } else {
      // Fallback to legacy notifications gateway if root socket isn't initialized yet
      this.gateway.sendNotification(userId, title, message, type).catch(err => {
        console.warn('Fallback notification send failed:', err);
      });
    }

    return notification;
  }

  async getRecent(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50, // Increased from 20 for better history
    });
  }

  async markAsRead(id: string) {
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async delete(id: string) {
    return this.prisma.notification.delete({
      where: { id },
    });
  }

  async deleteAll(userId: string) {
    return this.prisma.notification.deleteMany({
      where: { userId },
    });
  }

  getOnlineDoctorIds(): string[] {
    if (TelemedicineGateway.instance) {
      return TelemedicineGateway.instance.getOnlineDoctorIds();
    }
    return this.gateway.getOnlineDoctorIds();
  }
}
