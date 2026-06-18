import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(userId: string, action: string, entityType: string, entityId: string, details?: any, ipAddress?: string) {
    try {
      return await this.prisma.auditLog.create({
        data: {
          userId,
          action,
          entityType,
          entityId,
          details: details ? JSON.parse(JSON.stringify(details)) : undefined,
          ipAddress
        }
      });
    } catch (error) {
      console.error('Failed to write audit log:', error);
    }
  }

  async getAuditTrail(entityType: string, entityId: string) {
    return this.prisma.auditLog.findMany({
      where: { entityType, entityId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getActivityByUser(userId: string, skip?: number, take?: number) {
    return this.prisma.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip: skip ?? undefined,
      take: take ?? 50
    });
  }

  async getRecentLogs(limit = 20) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit
    });
  }
}
