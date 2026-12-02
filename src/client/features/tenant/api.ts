import type { QueryClient } from '@tanstack/react-query';
import {
  type RefusalResponse,
  refusalResponseSchema,
  type SessionResponse,
  sessionResponseSchema,
} from '../../../shared/session.js';
import { call } from '../../common/api.js';

export const SESSION_KEY = ['session'] as const;

/** Signed out: the session reads null and nothing of the last tenant stays in memory. */
export function signedOut(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
  queryClient.setQueryData(SESSION_KEY, { tenantId: null });
}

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
