import {
  type RefusalResponse,
  refusalResponseSchema,
  type SessionResponse,
  sessionResponseSchema,
} from '../../../shared/session.js';

/** A failed API call; `status` lets the app react to 401 (signed out) and 404. */
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API answered ${String(status)}`);
  }
}

async function call(path: string, method = 'GET'): Promise<Response> {
  const response = await fetch(path, {
    method,
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
  });
  if (!response.ok) {
    throw new ApiError(response.status);
  }
  return response;
}

export const SESSION_KEY = ['session'] as const;

export async function fetchSession(): Promise<SessionResponse> {
  return sessionResponseSchema.parse(await (await call('/session')).json());
}

export async function fetchRefusal(): Promise<RefusalResponse> {
  return refusalResponseSchema.parse(await (await call('/auth/refusal')).json());
}

export async function endAllSessions(): Promise<void> {
  await call('/sessions', 'DELETE');
}

/** Where "Entrar com Google" goes: a full page load, so Google's pages take over. */
export function signInUrl(returnTo: string): string {
  return returnTo === '/'
    ? '/auth/google'
    : `/auth/google?returnTo=${encodeURIComponent(returnTo)}`;
}
