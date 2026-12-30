import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

export interface SessionUser {
  id: string;
  userId: string;
  sub: string;
  email: string;
  role: string;
}

interface SessionPayload {
  sub?: string;
  type?: string;
  iat?: number;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Checks the account on every request, so a suspension, role change or
   * password reset takes effect at once and not when the token expires.
   */
  async fromPayload(payload: SessionPayload): Promise<SessionUser> {
    // Special-purpose tokens, such as health passports, are not logins.
    if (!payload?.sub || payload.type) {
      throw new UnauthorizedException('Please sign in again.');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        passwordChangedAt: true,
      },
    });
    const issuedAt = payload.iat ?? 0;
    const changedAt = user?.passwordChangedAt
      ? Math.floor(user.passwordChangedAt.getTime() / 1000)
      : 0;
    if (!user || user.status !== 'ACTIVE' || issuedAt < changedAt) {
      throw new UnauthorizedException('Please sign in again.');
    }
    return {
      id: user.id,
      userId: user.id,
      sub: user.id,
      email: user.email,
      role: user.role,
    };
  }

  async fromToken(token: string): Promise<SessionUser> {
    try {
      return await this.fromPayload(
        await this.jwt.verifyAsync<SessionPayload>(token),
      );
    } catch {
      throw new UnauthorizedException('Please sign in again.');
    }
  }
}
