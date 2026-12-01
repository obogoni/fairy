import { Controller, Get, NotFoundException, Query, Req, Res, UseGuards } from '@nestjs/common';
import { SkipThrottle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { z } from 'zod';
import {
  type RefusalReason,
  refusalReasons,
  type RefusalResponse,
} from '../../../shared/session.js';
import { serializeError } from '../../common/errors.js';
import { Public } from '../../common/public.decorator.js';
import { safeReturnTo } from './authority.js';
import {
  clearedCookieOptions,
  cookieOptions,
  readCookie,
  REFUSAL_COOKIE,
  REFUSAL_MAX_AGE_MS,
  SESSION_COOKIE,
  SESSION_MAX_AGE_MS,
  SIGNIN_COOKIE,
  SIGNIN_MAX_AGE_MS,
} from './cookies.js';
import { OidcClient, type SignInChecks } from './oidc.client.js';
import { SessionService } from './session.service.js';
import { SignInService } from './sign-in.service.js';

const signInChecksSchema = z.object({
  state: z.string().min(1),
  nonce: z.string().min(1),
  verifier: z.string().min(43),
  returnTo: z.string(),
});

const refusalCookieSchema = z.object({
  reason: z.enum(refusalReasons),
  email: z.string(),
  /** When the refusal happened, in ms: the cookie is honoured for 5 minutes only. */
  at: z.number(),
});

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decode<T>(schema: z.ZodType<T>, raw: unknown): T | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  try {
    const parsed = schema.safeParse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

/** The query string as received, without the leading `?`; never logged (D4). */
function rawQuery(req: Request): string {
  const at = req.originalUrl.indexOf('?');
  return at === -1 ? '' : req.originalUrl.slice(at + 1);
}

/**
 * Google sign-in. Throttled per client address and route (door 5), with the `signin` limit
 * TenantModule sets: 10 requests a minute.
 * Every outcome is a redirect; refusals create nothing.
 */
@Controller('auth')
@Public()
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    private readonly oidc: OidcClient,
    private readonly signIns: SignInService,
    private readonly sessions: SessionService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AuthController.name);
  }

  @Get('google')
  async start(@Query('returnTo') returnTo: unknown, @Res() res: Response): Promise<void> {
    try {
      const { url, checks } = await this.oidc.start(safeReturnTo(returnTo));
      res.cookie(SIGNIN_COOKIE, encode(checks), cookieOptions(SIGNIN_MAX_AGE_MS));
      res.redirect(302, url);
    } catch {
      this.logger.warn({ outcome: 'failed', step: 'start' }, 'auth.signin');
      res.redirect(302, '/entrar');
    }
  }

  @Get('google/callback')
  async callback(@Req() req: Request, @Res() res: Response): Promise<void> {
    const checks: SignInChecks | undefined = decode(
      signInChecksSchema,
      readCookie(req, SIGNIN_COOKIE),
    );
    res.clearCookie(SIGNIN_COOKIE, clearedCookieOptions());
    if (checks === undefined) {
      this.logger.info({ outcome: 'failed', step: 'state_cookie' }, 'auth.signin');
      res.redirect(302, '/entrar');
      return;
    }
    let identity;
    try {
      identity = await this.oidc.finish(rawQuery(req), checks);
    } catch {
      // A cancelled sign-in, a forged state or a refused code. The error is not logged: its
      // message can repeat the issuer's response.
      this.logger.info({ outcome: 'failed', step: 'callback' }, 'auth.signin');
      res.redirect(302, '/entrar');
      return;
    }
    let outcome: { token: string } | { refusal: RefusalReason };
    try {
      const result = await this.signIns.signIn(identity);
      outcome =
        result.outcome === 'signed_in'
          ? { token: await this.sessions.create(result.tenantId) }
          : { refusal: result.outcome };
    } catch (error) {
      // The database failed: nothing is half-signed-in, and the dentist gets Entrar back
      // instead of a JSON error page. Logged through the serializer only (logging.md).
      this.logger.error(
        { outcome: 'failed', step: 'database', error: serializeError(error) },
        'auth.signin',
      );
      res.redirect(302, '/entrar');
      return;
    }
    if ('token' in outcome) {
      res.cookie(SESSION_COOKIE, outcome.token, cookieOptions(SESSION_MAX_AGE_MS));
      res.redirect(302, safeReturnTo(checks.returnTo));
      return;
    }
    const refusal = { reason: outcome.refusal, email: identity.email };
    res.cookie(
      REFUSAL_COOKIE,
      encode({ ...refusal, at: Date.now() }),
      cookieOptions(REFUSAL_MAX_AGE_MS),
    );
    res.redirect(302, '/acesso-recusado');
  }

  /** The refused reason and address, once: the cookie is cleared as it is read (AD-003). */
  @SkipThrottle({ signin: true })
  @Get('refusal')
  refusal(@Req() req: Request, @Res({ passthrough: true }) res: Response): RefusalResponse {
    const raw = readCookie(req, REFUSAL_COOKIE);
    if (raw !== undefined) {
      res.clearCookie(REFUSAL_COOKIE, clearedCookieOptions());
    }
    const refusal = decode(refusalCookieSchema, raw);
    const age = refusal === undefined ? Infinity : Date.now() - refusal.at;
    if (refusal === undefined || age < 0 || age > REFUSAL_MAX_AGE_MS) {
      throw new NotFoundException();
    }
    return { reason: refusal.reason, email: refusal.email };
  }
}
