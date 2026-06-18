import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Observable } from 'rxjs';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class WsJwtGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const client = context.switchToWs().getClient();
    const authHeader = client?.handshake?.headers?.authorization as string | undefined;
    const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const handshakeToken = client?.handshake?.auth?.token as string | undefined;
    const token = handshakeToken || headerToken;
    if (!token) {
      throw new UnauthorizedException('Missing websocket auth token');
    }

    const secret = this.configService.get<string>('JWT_SECRET') || 'default_secret';
    const payload = this.jwtService.verify(token, { secret });
    client.data = client.data || {};
    client.data.user = { 
      id: payload.sub, 
      userId: payload.sub, 
      sub: payload.sub, 
      role: payload.role, 
      email: payload.email 
    };
    return true;
  }
}
