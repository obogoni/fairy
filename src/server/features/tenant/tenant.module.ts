import { isIP } from 'node:net';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { OidcClient } from './oidc.client.js';
import { SessionController } from './session.controller.js';
import { SessionGuard } from './session.guard.js';
import { SessionService } from './session.service.js';
import { SignInService } from './sign-in.service.js';

/**
 * The client address the throttle counts: Cloudflare's `CF-Connecting-IP` when it holds an IP,
 * as the request line reads it, else the socket's address (cloudflare.md).
 */
function clientAddress(req: Record<string, unknown>): string {
  const headers = req.headers as Record<string, unknown> | undefined;
  const forwarded = headers?.['cf-connecting-ip'];
  if (typeof forwarded === 'string' && isIP(forwarded) !== 0) {
    return forwarded;
  }
  const socket = req.socket as { remoteAddress?: string } | undefined;
  return socket?.remoteAddress ?? 'unknown';
}

@Module({
  imports: [
    // Counters live in this process's memory: one VM, one color serving at a time.
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'signin', limit: 10, ttl: 60_000 }],
      getTracker: clientAddress,
      setHeaders: false,
    }),
  ],
  controllers: [AuthController, SessionController],
  providers: [
    OidcClient,
    SignInService,
    SessionService,
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
})
export class TenantModule {}
