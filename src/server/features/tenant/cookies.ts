import type { CookieOptions, Request } from 'express';

/**
 * Every cookie Fairy sets has the `__Host-` prefix: the browser refuses it unless it is Secure,
 * has Path=/ and no Domain, so no other site on the shared domain can read or plant it (ADR 0013).
 */
export const SESSION_COOKIE = '__Host-fairy_session';
/** state, nonce, PKCE verifier and returnTo, between /auth/google and the callback. */
export const SIGNIN_COOKIE = '__Host-fairy_signin';
/** The refused reason and address, read once by GET /auth/refusal (AD-003). */
export const REFUSAL_COOKIE = '__Host-fairy_refusal';

export const SESSION_DAYS = 30;
export const SESSION_MAX_AGE_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
export const SIGNIN_MAX_AGE_MS = 10 * 60 * 1000;
export const REFUSAL_MAX_AGE_MS = 5 * 60 * 1000;

/** No `domain`: a `__Host-` cookie must not have one. Express turns maxAge (ms) into Max-Age (s). */
export function cookieOptions(maxAgeMs: number): CookieOptions {
  return { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: maxAgeMs };
}

export function clearedCookieOptions(): CookieOptions {
  return { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };
}

/** A cookie's raw value as cookie-parser read it; unknown, since the browser sends anything. */
export function readCookie(req: Request, name: string): unknown {
  return (req.cookies as Record<string, unknown> | undefined)?.[name];
}
