import { Controller, Delete, Get, HttpCode, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { SessionResponse } from '../../../shared/session.js';
import { SessionOptional, type SessionRequest, TenantId } from '../../common/session.decorators.js';
import { clearedCookieOptions, SESSION_COOKIE } from './cookies.js';
import { SessionService } from './session.service.js';

@Controller()
export class SessionController {
  constructor(private readonly sessions: SessionService) {}

  /** Who is signed in: the tenant's opaque id, or null. */
  @SessionOptional()
  @Get('session')
  current(@Req() req: SessionRequest): SessionResponse {
    return { tenantId: req.tenantId ?? null };
  }

  /** "Sair de todos os aparelhos": ends every session of the tenant, this one included. */
  @Delete('sessions')
  @HttpCode(204)
  async endAll(
    @TenantId() tenantId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.sessions.endAll(tenantId);
    // SessionGuard renewed the cookie on the way in; only the clearing one may go out.
    res.removeHeader('Set-Cookie');
    res.clearCookie(SESSION_COOKIE, clearedCookieOptions());
  }
}
