import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelemedicineGateway } from '../telemedicine/telemedicine.gateway';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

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

    // 2. Tell the user's open pages
    TelemedicineGateway.instance?.emitToUser(userId, 'notification', notification);

    return notification;
  }

  async getRecent(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50, // Increased from 20 for better history
    });
  }

  async markAsRead(userId: string, id: string) {
    return this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async delete(userId: string, id: string) {
    return this.prisma.notification.deleteMany({
      where: { id, userId },
    });
  }

  async deleteAll(userId: string) {
    return this.prisma.notification.deleteMany({
      where: { userId },
    });
  }

  getOnlineDoctorIds(): string[] {
    return TelemedicineGateway.instance?.getOnlineDoctorIds() ?? [];
  }
}
