import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Socket } from 'socket.io';
import { SessionService, SessionUser } from './session.service';

const RECHECK_MS = 60_000;

export interface SocketData {
  user?: SessionUser;
  checkedAt?: number;
}

@Injectable()
export class WsJwtGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<Socket>();
    const data = client.data as SocketData;
    if (data.user && Date.now() - (data.checkedAt ?? 0) < RECHECK_MS) {
      return true;
    }

    const header = client.handshake.headers.authorization;
    const token =
      (client.handshake.auth as { token?: string }).token ||
      (header?.startsWith('Bearer ') ? header.slice(7) : undefined);
    if (!token) throw new UnauthorizedException('Missing websocket auth token');

    data.user = undefined;
    data.user = await this.sessions.fromToken(token);
    data.checkedAt = Date.now();
    return true;
  }
}
