import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
type App = Parameters<typeof request>[0];

/** What the mock issuer puts in the ID token (compose.yaml, service `oidc`). */
export interface MockIdentity {
  sub: string;
  email: string;
  emailVerified?: boolean;
  hd?: string;
}

export interface SignInRun {
  /** The callback's response: a 302 with the outcome. */
  callback: request.Response;
  /** Every Set-Cookie of the callback, as `name=value` pairs, ready for the next request. */
  cookies: string[];
  location: string;
}

/** `name=value` pairs from a response's Set-Cookie headers, dropping cleared ones. */
export function cookiesOf(response: request.Response): string[] {
  const raw = response.headers['set-cookie'] as unknown;
  const list = Array.isArray(raw) ? (raw as string[]) : typeof raw === 'string' ? [raw] : [];
  return list.map((line) => line.split(';')[0] ?? '').filter((pair) => !pair.endsWith('='));
}

/** The Set-Cookie line for one cookie name, attributes included. */
export function setCookieLine(response: request.Response, name: string): string | undefined {
  const raw = response.headers['set-cookie'] as unknown;
  const list = Array.isArray(raw) ? (raw as string[]) : typeof raw === 'string' ? [raw] : [];
  return list.filter((line) => line.startsWith(`${name}=`)).at(-1);
}

/** Signs in to the issuer's login form as the given identity; returns the callback URL. */
export async function issuerLogin(authorizeUrl: string, identity: MockIdentity): Promise<URL> {
  const claims: Record<string, unknown> = {
    email: identity.email,
    email_verified: identity.emailVerified ?? true,
  };
  if (identity.hd !== undefined) {
    claims.hd = identity.hd;
  }
  const response = await fetch(authorizeUrl, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: identity.sub, claims: JSON.stringify(claims) }),
  });
  const location = response.headers.get('location');
  if (response.status !== 302 || location === null) {
    throw new Error(`Issuer login answered ${String(response.status)}`);
  }
  return new URL(location);
}

/** The whole sign-in, through the app and the mock issuer, as one browser would. */
export async function signIn(
  server: App,
  identity: MockIdentity,
  options: { returnTo?: string; ip?: string } = {},
): Promise<SignInRun> {
  const ip = options.ip ?? `10.${String(Math.floor(Math.random() * 250))}.0.1`;
  const start = await request(server)
    .get('/auth/google')
    .query(options.returnTo === undefined ? {} : { returnTo: options.returnTo })
    .set('CF-Connecting-IP', ip);
  if (start.status !== 302) {
    throw new Error(`GET /auth/google answered ${String(start.status)}`);
  }
  const callbackUrl = await issuerLogin(start.headers.location as string, identity);
  const callback = await request(server)
    .get(`${callbackUrl.pathname}${callbackUrl.search}`)
    .set('CF-Connecting-IP', ip)
    .set('Cookie', cookiesOf(start));
  return {
    callback,
    cookies: cookiesOf(callback),
    location: callback.headers.location as string,
  };
}

/** A fresh Google subject and Gmail address for one test. */
export function newIdentity(overrides: Partial<MockIdentity> = {}): MockIdentity {
  const id = randomUUID().slice(0, 8);
  return { sub: `sub-${id}`, email: `dentista.${id}@gmail.com`, ...overrides };
}

/** Owner-side access for arranging and inspecting rows; the owner bypasses RLS in tests. */
export async function asOwner<T>(ownerUrl: string, fn: (client: pg.Client) => Promise<T>) {
  const client = new pg.Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export async function invite(ownerUrl: string, email: string): Promise<void> {
  await asOwner(ownerUrl, (client) =>
    client.query('insert into invitations (id, email) values ($1, $2)', [randomUUID(), email]),
  );
}

export interface Snapshot {
  tenants: unknown[];
  invitations: unknown[];
  sessions: unknown[];
}

/** Every row of the three tables, ordered, for before/after comparisons. */
export async function snapshot(ownerUrl: string): Promise<Snapshot> {
  return asOwner(ownerUrl, async (client) => ({
    tenants: (await client.query('select * from tenants order by id')).rows,
    invitations: (await client.query('select * from invitations order by id')).rows,
    sessions: (await client.query('select * from sessions order by id')).rows,
  }));
}
