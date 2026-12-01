import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { IS_PUBLIC } from '../../common/public.decorator.js';
import { SESSION_OPTIONAL, type SessionRequest } from '../../common/session.decorators.js';
import {
  clearedCookieOptions,
  cookieOptions,
  SESSION_COOKIE,
  SESSION_MAX_AGE_MS,
} from './cookies.js';
import { SessionService } from './session.service.js';

/**
 * Global: every route needs a live session unless marked @Public() (health, the SPA fallback,
 * sign-in) or @SessionOptional(). Public routes never touch the database. Each authenticated
 * request renews the session for 30 days and re-sends the cookie.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }
    const http = context.switchToHttp();
    const req = http.getRequest<SessionRequest>();
    const res = http.getResponse<Response>();
    const token: unknown = (req.cookies as Record<string, unknown> | undefined)?.[SESSION_COOKIE];
    const tenantId = await this.sessions.resolve(token);
    if (tenantId !== undefined && typeof token === 'string') {
      req.tenantId = tenantId;
      res.cookie(SESSION_COOKIE, token, cookieOptions(SESSION_MAX_AGE_MS));
      return true;
    }
    if (token !== undefined) {
      res.clearCookie(SESSION_COOKIE, clearedCookieOptions());
    }
    if (this.reflector.getAllAndOverride<boolean>(SESSION_OPTIONAL, targets)) {
      return true;
    }
    throw new UnauthorizedException();
  }
}
