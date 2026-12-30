import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
    super({
      adapter,
      // Never loaded unless a query asks for them by name, so a forgotten
      // `include: { user: true }` can't leak them in a reply.
      omit: {
        user: {
          password: true,
          resetPin: true,
          resetPinExpiry: true,
          resetPinAttempts: true,
          resetToken: true,
          resetTokenExpiry: true,
          resetPasswordToken: true,
          resetPasswordExpires: true,
          passwordChangedAt: true,
        },
        doctorProfile: { nrc: true },
      },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

