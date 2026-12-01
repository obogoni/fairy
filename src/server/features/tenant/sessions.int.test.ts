import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { asOwner, invite, newIdentity, setCookieLine, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

const DAY_MS = 24 * 60 * 60 * 1000;

describe('sessions', () => {
  let testApp: TestApp;
  let server: ReturnType<TestApp['app']['getHttpServer']>;

  beforeAll(async () => {
    testApp = await createTestApp({ DATABASE_URL: db.appUrl });
    server = testApp.app.getHttpServer();
  });

  afterAll(async () => {
    await testApp.close();
  });

  /** An invited dentist signed in once: their tenant id and cookies. */
  async function signedIn() {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const run = await signIn(server, identity);
    const session = await request(server).get('/session').set('Cookie', run.cookies);
    return { cookies: run.cookies, tenantId: (session.body as { tenantId: string }).tenantId };
  }

  async function setExpiry(tenantId: string, sqlInterval: string): Promise<void> {
    await asOwner(db.ownerUrl, (client) =>
      client.query(`update sessions set expires_at = now() + $2::interval where tenant_id = $1`, [
        tenantId,
        sqlInterval,
      ]),
    );
  }

  async function sessionRows(tenantId: string) {
    return asOwner(db.ownerUrl, async (client) => {
      const result = await client.query<{ expires_at: Date }>(
        'select expires_at from sessions where tenant_id = $1',
        [tenantId],
      );
      return result.rows;
    });
  }

  it('a live session renews expires_at and the cookie', async () => {
    const { cookies, tenantId } = await signedIn();
    await setExpiry(tenantId, '1 day');

    const response = await request(server).get('/session').set('Cookie', cookies);

    expect(response.body).toEqual({ tenantId });
    const [row] = await sessionRows(tenantId);
    const expected = Date.now() + 30 * DAY_MS;
    expect(Math.abs((row?.expires_at.getTime() ?? 0) - expected)).toBeLessThan(5_000);
    const line = setCookieLine(response, '__Host-fairy_session') ?? '';
    expect(line).toContain('Max-Age=2592000');
    expect(line.split(';')[0]).toBe(cookies.find((c) => c.startsWith('__Host-fairy_session=')));
  });

  it('a session renewed within the last day is not written again', async () => {
    const { cookies, tenantId } = await signedIn();
    // Renewed 12 hours ago: 29.5 days left, above the 29-day threshold.
    await setExpiry(tenantId, '29 days 12 hours');
    const [before] = await sessionRows(tenantId);

    const response = await request(server).get('/session').set('Cookie', cookies);

    expect(response.body).toEqual({ tenantId });
    const [after] = await sessionRows(tenantId);
    expect(after?.expires_at.getTime()).toBe(before?.expires_at.getTime());
    // Renewed a day and a minute ago: renewed again.
    await setExpiry(tenantId, '28 days 23 hours 59 minutes');
    await request(server).get('/session').set('Cookie', cookies);
    const [renewed] = await sessionRows(tenantId);
    expect(
      Math.abs((renewed?.expires_at.getTime() ?? 0) - (Date.now() + 30 * DAY_MS)),
    ).toBeLessThan(5_000);
  });

  it('a session expires 30 days after last use and is deleted', async () => {
    const recent = await signedIn();
    // Last used 29 days and 23 hours ago: one hour left.
    await setExpiry(recent.tenantId, '1 hour');
    const stillValid = await request(server).get('/session').set('Cookie', recent.cookies);
    expect(stillValid.body).toEqual({ tenantId: recent.tenantId });

    const old = await signedIn();
    // Last used 30 days and 1 second ago.
    await setExpiry(old.tenantId, '-1 second');
    const expired = await request(server).delete('/sessions').set('Cookie', old.cookies);
    expect(expired.status).toBe(401);
    expect(expired.body).toEqual({ type: 'unauthorized', title: 'Unauthorized', status: 401 });
    expect(await sessionRows(old.tenantId)).toEqual([]);
  });

  it('without a valid session protected routes are 401 and GET /session is null', async () => {
    const cases: Record<string, string | undefined> = {
      none: undefined,
      malformed: '__Host-fairy_session=nao-e-um-token',
      unknown: `__Host-fairy_session=${'A'.repeat(43)}`,
    };
    for (const [name, cookie] of Object.entries(cases)) {
      const del = request(server).delete('/sessions');
      const deleted = cookie === undefined ? await del : await del.set('Cookie', cookie);
      expect(deleted.status, name).toBe(401);
      expect(deleted.headers['content-type'], name).toMatch(/^application\/problem\+json/);
      expect(deleted.body, name).toEqual({
        type: 'unauthorized',
        title: 'Unauthorized',
        status: 401,
      });

      const get = request(server).get('/session');
      const session = cookie === undefined ? await get : await get.set('Cookie', cookie);
      expect(session.status, name).toBe(200);
      expect(session.text, name).toBe('{"tenantId":null}');
    }
  });

  it('GET /session returns the signed-in tenant', async () => {
    const { cookies, tenantId } = await signedIn();
    const tenant = await asOwner(db.ownerUrl, (client) =>
      client.query<{ id: string }>('select id from tenants where id = $1', [tenantId]),
    );
    expect(tenant.rows).toEqual([{ id: tenantId }]);
    const response = await request(server).get('/session').set('Cookie', cookies);
    expect(response.status).toBe(200);
    expect(response.text).toBe(`{"tenantId":"${tenantId}"}`);
  });

  it('DELETE /sessions ends every session of the tenant and clears the cookie', async () => {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const phone = await signIn(server, identity);
    const desktop = await signIn(server, identity);
    const session = await request(server).get('/session').set('Cookie', phone.cookies);
    const { tenantId } = session.body as { tenantId: string };
    expect(await sessionRows(tenantId)).toHaveLength(2);

    const ended = await request(server).delete('/sessions').set('Cookie', phone.cookies);

    expect(ended.status).toBe(204);
    expect(ended.text).toBe('');
    const setCookies = ended.headers['set-cookie'] as unknown as string[];
    expect(setCookies).toHaveLength(1);
    expect(setCookies[0]).toMatch(/^__Host-fairy_session=;/);
    expect(setCookies[0]).toContain('Expires=Thu, 01 Jan 1970');
    expect(await sessionRows(tenantId)).toEqual([]);
    const other = await request(server).delete('/sessions').set('Cookie', desktop.cookies);
    expect(other.status).toBe(401);
    const otherSession = await request(server).get('/session').set('Cookie', desktop.cookies);
    expect(otherSession.body).toEqual({ tenantId: null });
  });

  it('DELETE /sessions leaves other tenants signed in', async () => {
    const a = await signedIn();
    const b = await signedIn();
    expect((await request(server).delete('/sessions').set('Cookie', a.cookies)).status).toBe(204);

    const stillB = await request(server).get('/session').set('Cookie', b.cookies);
    expect(stillB.body).toEqual({ tenantId: b.tenantId });
    expect(await sessionRows(b.tenantId)).toHaveLength(1);
  });

  it('DELETE /sessions with a form body is refused and ends nothing', async () => {
    const { cookies, tenantId } = await signedIn();
    const response = await request(server)
      .delete('/sessions')
      .set('Cookie', cookies)
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send('sair=1');
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ type: 'bad_request', status: 400 });
    expect(await sessionRows(tenantId)).toHaveLength(1);
  });
});
