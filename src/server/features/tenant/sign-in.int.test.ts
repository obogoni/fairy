import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  asOwner,
  cookiesOf,
  invite,
  issuerLogin,
  newIdentity,
  setCookieLine,
  signIn,
  snapshot,
} from '../../test-support/sign-in.js';
import {
  createTestApp,
  TEST_CLIENT_ID,
  TEST_ISSUER,
  type TestApp,
  UNREACHABLE_DATABASE_URL,
} from '../../test-support/test-app.js';

const db = inject('db');

interface TenantRow {
  id: string;
  google_subject: string | null;
  email: string | null;
}

async function tenantsWithSubject(sub: string): Promise<TenantRow[]> {
  return asOwner(db.ownerUrl, async (client) => {
    const result = await client.query<TenantRow>(
      'select id, google_subject, email from tenants where google_subject = $1',
      [sub],
    );
    return result.rows;
  });
}

function decodeCookie(pair: string): Record<string, unknown> {
  const value = decodeURIComponent(pair.slice(pair.indexOf('=') + 1));
  return JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Record<string, unknown>;
}

function encodeCookie(name: string, value: object): string {
  return `${name}=${Buffer.from(JSON.stringify(value)).toString('base64url')}`;
}

describe('sign-in', () => {
  let testApp: TestApp;
  let server: ReturnType<TestApp['app']['getHttpServer']>;

  beforeAll(async () => {
    testApp = await createTestApp({ DATABASE_URL: db.appUrl });
    server = testApp.app.getHttpServer();
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('GET /auth/google redirects to the issuer with prompt, state, nonce and PKCE', async () => {
    const response = await request(server).get('/auth/google').set('CF-Connecting-IP', '10.1.1.1');
    expect(response.status).toBe(302);
    const location = new URL(response.headers.location as string);
    expect(`${location.origin}${location.pathname}`).toBe(`${TEST_ISSUER}/authorize`);
    const params = location.searchParams;
    expect(params.get('prompt')).toBe('select_account');
    expect(params.get('response_type')).toBe('code');
    expect(params.get('client_id')).toBe(TEST_CLIENT_ID);
    expect(params.get('redirect_uri')).toBe('http://localhost:3000/auth/google/callback');
    expect(params.get('scope')).toBe('openid email');
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('state')?.length).toBeGreaterThanOrEqual(20);
    expect(params.get('nonce')?.length).toBeGreaterThanOrEqual(20);
    expect(params.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const cookie = setCookieLine(response, '__Host-fairy_signin');
    expect(cookie).toBeDefined();
    const checks = decodeCookie(cookiesOf(response)[0] ?? '');
    expect(checks.state).toBe(params.get('state'));
    expect(checks.nonce).toBe(params.get('nonce'));
    const challenge = createHash('sha256').update(String(checks.verifier)).digest('base64url');
    expect(challenge).toBe(params.get('code_challenge'));
  });

  it('first sign-in with a pending invitation creates the tenant and accepts it', async () => {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const before = await snapshot(db.ownerUrl);

    const run = await signIn(server, identity, { returnTo: '/ajustes' });

    expect(run.callback.status).toBe(302);
    expect(run.location).toBe('/ajustes');
    const created = await tenantsWithSubject(identity.sub);
    expect(created).toHaveLength(1);
    const tenant = created[0];
    expect(tenant?.email).toBe(identity.email);
    const after = await snapshot(db.ownerUrl);
    expect(after.tenants).toHaveLength(before.tenants.length + 1);
    expect(after.sessions).toHaveLength(before.sessions.length + 1);
    const invitation = await asOwner(db.ownerUrl, (client) =>
      client.query<{ tenant_id: string; accepted_at: Date | null }>(
        'select tenant_id, accepted_at from invitations where email = $1',
        [identity.email],
      ),
    );
    expect(invitation.rows[0]?.tenant_id).toBe(tenant?.id);
    expect(invitation.rows[0]?.accepted_at).toBeInstanceOf(Date);
    const session = await request(server).get('/session').set('Cookie', run.cookies);
    expect(session.body).toEqual({ tenantId: tenant?.id });
  });

  it('a later sign-in by the same subject with a new e-mail keeps the tenant and updates the e-mail', async () => {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    await signIn(server, identity);
    const [first] = await tenantsWithSubject(identity.sub);
    const tenantCount = (await snapshot(db.ownerUrl)).tenants.length;

    const renamed = { ...identity, email: identity.email.replace('@', '.nova@') };
    const run = await signIn(server, renamed);

    expect(run.callback.status).toBe(302);
    expect(run.location).toBe('/');
    const after = await tenantsWithSubject(identity.sub);
    expect(after).toEqual([{ id: first?.id, google_subject: identity.sub, email: renamed.email }]);
    expect((await snapshot(db.ownerUrl)).tenants).toHaveLength(tenantCount);
    const session = await request(server).get('/session').set('Cookie', run.cookies);
    expect(session.body).toEqual({ tenantId: first?.id });
  });

  it('two simultaneous first sign-ins by the same subject create one tenant', async () => {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    // Both browsers finish Google's side first, then both callbacks race.
    const starts = await Promise.all(
      ['10.2.0.1', '10.2.0.2'].map((ip) =>
        request(server).get('/auth/google').set('CF-Connecting-IP', ip),
      ),
    );
    const callbacks = await Promise.all(
      starts.map((start) => issuerLogin(start.headers.location as string, identity)),
    );
    const results = await Promise.all(
      callbacks.map((url, index) =>
        request(server)
          .get(`${url.pathname}${url.search}`)
          .set('Cookie', cookiesOf(starts[index] as request.Response)),
      ),
    );

    const tenants = await tenantsWithSubject(identity.sub);
    expect(tenants).toHaveLength(1);
    for (const result of results) {
      expect(result.status).toBe(302);
      expect(result.headers.location).toBe('/');
      const session = await request(server).get('/session').set('Cookie', cookiesOf(result));
      expect(session.body).toEqual({ tenantId: tenants[0]?.id });
    }
  });

  it('accept_invitation serializes two first sign-ins of the same subject', async () => {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const first = new pg.Client({ connectionString: db.appUrl });
    const second = new pg.Client({ connectionString: db.appUrl });
    await first.connect();
    await second.connect();
    try {
      const accept = (client: pg.Client) =>
        client.query<{ tenant_id: string | null; refusal: string | null }>(
          'select tenant_id, refusal from accept_invitation($1, $2, $3)',
          [identity.email, identity.sub, randomUUID()],
        );
      // The first holds its transaction open after accepting; the second must wait for it.
      await first.query('begin');
      const held = await accept(first);
      let secondDone = false;
      const waiting = accept(second).then((result) => {
        secondDone = true;
        return result;
      });
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(secondDone).toBe(false);
      await first.query('commit');
      const late = await waiting;

      expect(held.rows[0]?.refusal).toBeNull();
      expect(late.rows).toEqual([{ tenant_id: held.rows[0]?.tenant_id, refusal: null }]);
      expect(await tenantsWithSubject(identity.sub)).toHaveLength(1);
    } finally {
      await first.end();
      await second.end();
    }
  });

  it('the session cookie has the __Host- attributes and only its hash is stored', async () => {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const run = await signIn(server, identity);

    const line = setCookieLine(run.callback, '__Host-fairy_session') ?? '';
    const [pair, ...attributes] = line.split(';').map((part) => part.trim());
    const token = (pair ?? '').slice('__Host-fairy_session='.length);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(attributes).toEqual(
      expect.arrayContaining(['Max-Age=2592000', 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']),
    );
    expect(attributes.some((attribute) => attribute.toLowerCase().startsWith('domain'))).toBe(
      false,
    );

    const [tenant] = await tenantsWithSubject(identity.sub);
    const stored = await asOwner(db.ownerUrl, (client) =>
      client.query<{ token_hash: string }>('select token_hash from sessions where tenant_id = $1', [
        tenant?.id,
      ]),
    );
    expect(stored.rows).toEqual([{ token_hash: createHash('sha256').update(token).digest('hex') }]);
    const everything = JSON.stringify((await snapshot(db.ownerUrl)).sessions);
    expect(everything).not.toContain(token);
  });

  it('sign-in returns to a safe returnTo and to / otherwise', async () => {
    const cases: [string | undefined, string][] = [
      ['/ajustes', '/ajustes'],
      ['//evil.com', '/'],
      ['/\\evil.com', '/'],
      ['https://evil.com/x', '/'],
      ['ajustes', '/'],
      [undefined, '/'],
    ];
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    for (const [returnTo, expected] of cases) {
      const options = returnTo === undefined ? {} : { returnTo };
      const run = await signIn(server, identity, options);
      expect(run.location, String(returnTo)).toBe(expected);
    }
  });

  it('a failed callback creates nothing and returns to /entrar', async () => {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const before = await snapshot(db.ownerUrl);
    const begin = async () => {
      const start = await request(server).get('/auth/google').set('CF-Connecting-IP', '10.3.0.1');
      const callback = await issuerLogin(start.headers.location as string, identity);
      return { start, callback, cookies: cookiesOf(start) };
    };

    // The user cancelled at the issuer.
    const cancelled = await begin();
    const state = cancelled.callback.searchParams.get('state') ?? '';
    const issuerError = await request(server)
      .get('/auth/google/callback')
      .query({ error: 'access_denied', state })
      .set('Cookie', cancelled.cookies);

    // The state that came back is not the one this browser started.
    const forged = await begin();
    const wrongState = new URL(forged.callback);
    wrongState.searchParams.set('state', 'not-the-state-we-sent');
    const stateMismatch = await request(server)
      .get(`${wrongState.pathname}${wrongState.search}`)
      .set('Cookie', forged.cookies);

    // The callback arrives without the sign-in cookie.
    const cookieless = await begin();
    const noCookie = await request(server).get(
      `${cookieless.callback.pathname}${cookieless.callback.search}`,
    );

    // The issuer refuses the code: the verifier doesn't match the challenge.
    const tampered = await begin();
    const checks = decodeCookie(tampered.cookies[0] ?? '');
    const badVerifier = encodeCookie('__Host-fairy_signin', {
      ...checks,
      verifier: 'x'.repeat(43),
    });
    const badPkce = await request(server)
      .get(`${tampered.callback.pathname}${tampered.callback.search}`)
      .set('Cookie', badVerifier);

    // The ID token's nonce is not the one this browser sent.
    const replayed = await begin();
    const wrongNonce = encodeCookie('__Host-fairy_signin', {
      ...decodeCookie(replayed.cookies[0] ?? ''),
      nonce: 'not-the-nonce-we-sent',
    });
    const badNonce = await request(server)
      .get(`${replayed.callback.pathname}${replayed.callback.search}`)
      .set('Cookie', wrongNonce);

    for (const [name, response] of Object.entries({
      issuerError,
      stateMismatch,
      noCookie,
      badPkce,
      badNonce,
    })) {
      expect(response.status, name).toBe(302);
      expect(response.headers.location, name).toBe('/entrar');
      expect(setCookieLine(response, '__Host-fairy_session'), name).toBeUndefined();
    }
    expect(await snapshot(db.ownerUrl)).toEqual(before);
  });

  it('a database failure during the callback returns to /entrar', async () => {
    const down = await createTestApp({ DATABASE_URL: UNREACHABLE_DATABASE_URL });
    try {
      const run = await signIn(down.app.getHttpServer(), newIdentity());
      expect(run.callback.status).toBe(302);
      expect(run.location).toBe('/entrar');
      expect(setCookieLine(run.callback, '__Host-fairy_session')).toBeUndefined();
      const failed = down.logs().filter((line) => line.msg === 'auth.signin');
      expect(failed).toHaveLength(1);
      expect(failed[0]).toMatchObject({ outcome: 'failed', step: 'database', level: 50 });
    } finally {
      await down.close();
    }
  });

  it('an address with no invitation is refused with not_invited and nothing is created', async () => {
    const identity = newIdentity();
    const before = await snapshot(db.ownerUrl);

    const run = await signIn(server, identity);

    expect(run.callback.status).toBe(302);
    expect(run.location).toBe('/acesso-recusado');
    expect(setCookieLine(run.callback, '__Host-fairy_session')).toBeUndefined();
    const line = setCookieLine(run.callback, '__Host-fairy_refusal') ?? '';
    expect(line).toContain('Max-Age=300');
    expect(line).toContain('HttpOnly');
    expect(line).toContain('Secure');
    expect(await snapshot(db.ownerUrl)).toEqual(before);
    const refusal = await request(server).get('/auth/refusal').set('Cookie', run.cookies);
    expect(refusal.status).toBe(200);
    expect(refusal.body).toEqual({ reason: 'not_invited', email: identity.email });
  });

  it('a non-authoritative address is refused with unverified_address even when invited', async () => {
    const unverified = newIdentity({ emailVerified: false });
    const workspace = newIdentity({ email: `dentista.${String(Date.now())}@clinica.com.br` });
    const before = await snapshot(db.ownerUrl);
    await invite(db.ownerUrl, unverified.email);
    await invite(db.ownerUrl, workspace.email);
    const invited = await snapshot(db.ownerUrl);

    for (const identity of [unverified, workspace]) {
      const run = await signIn(server, identity);
      expect(run.location, identity.email).toBe('/acesso-recusado');
      const refusal = await request(server).get('/auth/refusal').set('Cookie', run.cookies);
      expect(refusal.body, identity.email).toEqual({
        reason: 'unverified_address',
        email: identity.email,
      });
    }
    const after = await snapshot(db.ownerUrl);
    expect(after).toEqual(invited);
    expect(after.tenants).toEqual(before.tenants);
  });

  it('an invitation accepted by another subject is refused with invitation_taken', async () => {
    const owner = newIdentity();
    await invite(db.ownerUrl, owner.email);
    const first = await signIn(server, owner);
    const [tenant] = await tenantsWithSubject(owner.sub);
    const before = await snapshot(db.ownerUrl);

    const intruder = { ...owner, sub: `${owner.sub}-other` };
    const run = await signIn(server, intruder);

    expect(run.location).toBe('/acesso-recusado');
    const refusal = await request(server).get('/auth/refusal').set('Cookie', run.cookies);
    expect(refusal.body).toEqual({ reason: 'invitation_taken', email: owner.email });
    expect(await snapshot(db.ownerUrl)).toEqual(before);
    expect(await tenantsWithSubject(owner.sub)).toEqual([tenant]);
    expect(await tenantsWithSubject(intruder.sub)).toEqual([]);
    const stillSignedIn = await request(server).get('/session').set('Cookie', first.cookies);
    expect(stillSignedIn.body).toEqual({ tenantId: tenant?.id });
  });

  it('GET /auth/refusal answers once and 404s without a fresh cookie', async () => {
    const run = await signIn(server, newIdentity());
    const once = await request(server).get('/auth/refusal').set('Cookie', run.cookies);
    expect(once.status).toBe(200);
    const cleared = setCookieLine(once, '__Host-fairy_refusal') ?? '';
    expect(cleared).toMatch(/^__Host-fairy_refusal=;/);
    expect(cleared).toContain('Expires=Thu, 01 Jan 1970');

    const stale = encodeCookie('__Host-fairy_refusal', {
      reason: 'not_invited',
      email: 'velho@gmail.com',
      at: Date.now() - 301_000,
    });
    const fresh = encodeCookie('__Host-fairy_refusal', {
      reason: 'not_invited',
      email: 'recente@gmail.com',
      at: Date.now() - 290_000,
    });
    for (const cookie of [undefined, stale, 'nao-e-um-cookie']) {
      const call = request(server).get('/auth/refusal');
      const response = cookie === undefined ? await call : await call.set('Cookie', cookie);
      expect(response.status, String(cookie)).toBe(404);
      expect(response.body, String(cookie)).toEqual({
        type: 'not_found',
        title: 'Not found',
        status: 404,
      });
    }
    const stillFresh = await request(server).get('/auth/refusal').set('Cookie', fresh);
    expect(stillFresh.status).toBe(200);
  });

  it('refusals store nothing about the refused address', async () => {
    const notInvited = newIdentity();
    const unverified = newIdentity({ emailVerified: false });
    const owner = newIdentity();
    await invite(db.ownerUrl, unverified.email);
    await invite(db.ownerUrl, owner.email);
    await signIn(server, owner);
    const taken = { ...owner, sub: `${owner.sub}-x`, email: owner.email };
    const before = await snapshot(db.ownerUrl);

    for (const identity of [notInvited, unverified, taken]) {
      const run = await signIn(server, identity);
      expect(run.location).toBe('/acesso-recusado');
    }

    const after = await snapshot(db.ownerUrl);
    expect(after).toEqual(before);
    const stored = JSON.stringify(after);
    expect(stored).not.toContain(notInvited.email);
    expect(stored).not.toContain(notInvited.sub);
    expect(stored).not.toContain(unverified.sub);
    expect(stored).not.toContain(taken.sub);
  });

  it('every tenant route answers no-store', async () => {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const start = await request(server).get('/auth/google').set('CF-Connecting-IP', '10.4.0.1');
    const callbackUrl = await issuerLogin(start.headers.location as string, identity);
    const callback = await request(server)
      .get(`${callbackUrl.pathname}${callbackUrl.search}`)
      .set('Cookie', cookiesOf(start));
    const refused = await signIn(server, newIdentity());
    const refusal = await request(server).get('/auth/refusal').set('Cookie', refused.cookies);
    const session = await request(server).get('/session').set('Cookie', cookiesOf(callback));
    const end = await request(server).delete('/sessions').set('Cookie', cookiesOf(callback));

    for (const [name, response] of Object.entries({ start, callback, refusal, session, end })) {
      expect(response.headers['cache-control'], name).toBe('no-store');
    }
    expect(end.status).toBe(204);
  });
});
