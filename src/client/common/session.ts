import { type QueryClient, queryOptions } from '@tanstack/react-query';
import {
  type RefusalResponse,
  refusalResponseSchema,
  type SessionResponse,
  sessionResponseSchema,
} from '../../shared/session.js';
import { call } from './api.js';
import { forgetTab } from './tab-storage.js';

export const SESSION_KEY = ['session'] as const;

async function fetchSession(): Promise<SessionResponse> {
  return sessionResponseSchema.parse(await (await call('/session')).json());
}

/** The signed-in tenant, or null: read once, kept until a 401 or a sign-out changes it. */
export function sessionQuery() {
  return queryOptions({ queryKey: SESSION_KEY, queryFn: fetchSession });
}

async function fetchRefusal(): Promise<RefusalResponse> {
  return refusalResponseSchema.parse(await (await call('/auth/refusal')).json());
}

/**
 * Why the last sign-in was refused. The server answers once and forgets (AD-003), so the answer
 * is kept for the page's life and never read again.
 */
export function refusalQuery() {
  return queryOptions({
    queryKey: ['refusal'],
    queryFn: fetchRefusal,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** Signed out: the session reads null and nothing of the last tenant stays in memory. */
export function signedOut(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
  queryClient.setQueryData(SESSION_KEY, { tenantId: null });
}

/** "Sair de todos os aparelhos": every session ends, and this tab forgets its forms. */
export async function endAllSessions(): Promise<void> {
  await call('/sessions', 'DELETE');
  forgetTab();
}

/** Where "Entrar com Google" goes: a full page load, so Google's pages take over. */
export function signInUrl(returnTo: string): string {
  return returnTo === '/'
    ? '/auth/google'
    : `/auth/google?returnTo=${encodeURIComponent(returnTo)}`;
}
