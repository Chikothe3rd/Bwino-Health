import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthContentService {
  constructor(private prisma: PrismaService) {}

  async getSyncContent() {
    // We only select id, title, and content to keep it lightweight for offline sync
    return this.prisma.healthContent.findMany({
      select: {
        id: true,
        title: true,
        content: true,
      },
    });
  }
}
