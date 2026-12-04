import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

describe('workplaces and settings', () => {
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

  function add(cookies: string[], body: unknown) {
    return request(server)
      .post('/workplaces')
      .set('Cookie', cookies)
      .send(body as object);
  }

  async function storedNames(tenantId: string): Promise<string[]> {
    return asOwner(db.ownerUrl, async (client) => {
      const result = await client.query<{ name: string }>(
        'select name from workplaces where tenant_id = $1 order by created_at, id',
        [tenantId],
      );
      return result.rows.map((row) => row.name);
    });
  }

  async function storedSettings(tenantId: string) {
    return asOwner(db.ownerUrl, async (client) => {
      const result = await client.query<{ default_duration_minutes: number; time_zone: string }>(
        'select default_duration_minutes, time_zone from tenants where id = $1',
        [tenantId],
      );
      return result.rows[0];
    });
  }

  it('POST /workplaces stores the name trimmed with spaces collapsed', async () => {
    const { cookies, tenantId } = await signedIn();

    const response = await add(cookies, { name: '  Odonto   Centro ' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/) as unknown,
      name: 'Odonto Centro',
      position: 1,
      archivedAt: null,
    });
    expect(await storedNames(tenantId)).toEqual(['Odonto Centro']);
  });

  it('POST /workplaces accepts 1 to 60 characters after normalising', async () => {
    const { cookies, tenantId } = await signedIn();
    const sixty = 'a'.repeat(60);
    const padded = `      ${'b'.repeat(58)}      `;

    for (const body of [{ name: '   ' }, { name: '' }, {}, { name: 'c'.repeat(61) }, { name: 7 }]) {
      const refused = await add(cookies, body);
      expect(refused.status, JSON.stringify(body)).toBe(400);
      expect(refused.body, JSON.stringify(body)).toMatchObject({ type: 'validation_error' });
    }
    expect((await add(cookies, { name: sixty })).status).toBe(201);
    expect((await add(cookies, { name: padded })).status).toBe(201);
    expect(await storedNames(tenantId)).toEqual([sixty, 'b'.repeat(58)]);
  });

  it('POST /workplaces refuses a name the tenant already has, ignoring case and spaces', async () => {
    const a = await signedIn();
    const b = await signedIn();
    expect((await add(a.cookies, { name: 'Odonto Centro' })).status).toBe(201);

    const taken = await add(a.cookies, { name: 'odonto  centro' });

    expect(taken.status).toBe(409);
    expect(taken.headers['content-type']).toContain('application/problem+json');
    expect(taken.body).toMatchObject({ type: 'workplace_name_taken', status: 409 });
    expect(await storedNames(a.tenantId)).toEqual(['Odonto Centro']);

    const other = await add(b.cookies, { name: 'Odonto Centro' });
    expect(other.status).toBe(201);
    expect(other.body).toMatchObject({ name: 'Odonto Centro', position: 1 });
  });

  it('POST /workplaces refuses the same name with decomposed or upper-case accents', async () => {
    const { cookies, tenantId } = await signedIn();
    expect((await add(cookies, { name: 'Clínica Norte' })).status).toBe(201);

    for (const name of ['Cli\u0301nica Norte', 'CLÍNICA NORTE', 'clínica\u200b norte']) {
      const response = await add(cookies, { name });
      expect(response.status, JSON.stringify(name)).toBe(409);
      expect(response.body, JSON.stringify(name)).toMatchObject({ type: 'workplace_name_taken' });
    }
    expect(await storedNames(tenantId)).toEqual(['Clínica Norte']);
  });

  it('POST /workplaces refuses a name of invisible characters only', async () => {
    const { cookies, tenantId } = await signedIn();
    for (const name of ['\u200b', '\u200b\u200c\ufeff', ' \u200d ']) {
      const response = await add(cookies, { name });
      expect(response.status, JSON.stringify(name)).toBe(400);
      expect(response.body, JSON.stringify(name)).toMatchObject({ type: 'validation_error' });
    }
    expect(await storedNames(tenantId)).toEqual([]);
  });

  it('two simultaneous adds of one name create one workplace', async () => {
    const { cookies, tenantId } = await signedIn();
    // The first insert is held open in its own transaction while the API adds the same name.
    const holder = new pg.Client({ connectionString: db.appUrl });
    await holder.connect();
    try {
      await holder.query('begin');
      await holder.query("select set_config('app.tenant_id', $1, true)", [tenantId]);
      await holder.query('insert into workplaces (id, tenant_id, name) values ($1, $2, $3)', [
        uuidv7(),
        tenantId,
        'Clínica Bela Vista',
      ]);

      const racing = add(cookies, { name: 'CLÍNICA bela vista' }).then((response) => response);
      // The API's insert waits on the open transaction's index entry.
      await new Promise((resolve) => setTimeout(resolve, 300));
      await holder.query('commit');

      const response = await racing;
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ type: 'workplace_name_taken' });
    } finally {
      await holder.end();
    }
    expect(await storedNames(tenantId)).toEqual(['Clínica Bela Vista']);
  });

  it('an add that starts first but inserts last takes the last position', async () => {
    const { cookies, tenantId } = await signedIn();
    const holder = new pg.Client({ connectionString: db.appUrl });
    await holder.connect();
    try {
      await holder.query('begin');
      await holder.query("select set_config('app.tenant_id', $1, true)", [tenantId]);
      await new Promise((resolve) => setTimeout(resolve, 50));

      const response = await add(cookies, { name: 'Odonto Centro' });
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ position: 1 });

      await holder.query('select 1 from tenants where id = app_tenant_id() for update');
      await holder.query('insert into workplaces (id, tenant_id, name) values ($1, $2, $3)', [
        uuidv7(),
        tenantId,
        'Clínica Norte',
      ]);
      await holder.query('commit');
    } finally {
      await holder.end();
    }
    expect(await storedNames(tenantId)).toEqual(['Odonto Centro', 'Clínica Norte']);
  });

  it('an add waits for one in flight, so its position never changes after the answer', async () => {
    const { cookies, tenantId } = await signedIn();
    const holder = new pg.Client({ connectionString: db.appUrl });
    await holder.connect();
    try {
      await holder.query('begin');
      await holder.query("select set_config('app.tenant_id', $1, true)", [tenantId]);
      await holder.query('select 1 from tenants where id = app_tenant_id() for update');
      await holder.query('insert into workplaces (id, tenant_id, name) values ($1, $2, $3)', [
        uuidv7(),
        tenantId,
        'Clínica Norte',
      ]);

      const racing = add(cookies, { name: 'Odonto Centro' }).then((response) => response);
      // The API's add waits on the tenant row the open transaction holds.
      await new Promise((resolve) => setTimeout(resolve, 300));
      await holder.query('commit');

      const response = await racing;
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ position: 2 });
    } finally {
      await holder.end();
    }
    expect(await storedNames(tenantId)).toEqual(['Clínica Norte', 'Odonto Centro']);
  });

  it("GET /workplaces lists the tenant's workplaces in creation order with positions", async () => {
    const a = await signedIn();
    const b = await signedIn();
    await add(b.cookies, { name: 'Outro Consultório' });
    // Ids chosen against creation order: the later workplace gets the smaller id.
    await asOwner(db.ownerUrl, async (client) => {
      const rows = [
        ['ffffffff', 'Clínica Bela Vista', '2026-01-01T10:00:00Z'],
        ['88888888', 'Odonto Centro', '2026-01-02T10:00:00Z'],
        ['00000000', 'Consultório Jardins', '2026-01-03T10:00:00Z'],
      ] as const;
      for (const [prefix, name, createdAt] of rows) {
        const id = `${prefix}-0000-7000-8000-${randomBytes(6).toString('hex')}`;
        await client.query(
          'insert into workplaces (id, tenant_id, name, created_at) values ($1, $2, $3, $4)',
          [id, a.tenantId, name, createdAt],
        );
      }
    });

    const response = await request(server).get('/workplaces').set('Cookie', a.cookies);

    expect(response.status).toBe(200);
    const body = response.body as { workplaces: { name: string; position: number }[] };
    expect(body.workplaces.map(({ name, position }) => ({ name, position }))).toEqual([
      { name: 'Clínica Bela Vista', position: 1 },
      { name: 'Odonto Centro', position: 2 },
      { name: 'Consultório Jardins', position: 3 },
    ]);
  });

  it('GET /settings starts at 60 minutes and Brasília', async () => {
    const { cookies } = await signedIn();
    const fromSignIn = await request(server).get('/settings').set('Cookie', cookies);
    expect(fromSignIn.status).toBe(200);
    expect(fromSignIn.body).toEqual({ defaultDurationMinutes: 60, timeZone: 'America/Sao_Paulo' });

    // A tenant row inserted with no settings named, signed in through a planted session.
    const bare = randomUUID();
    const token = randomBytes(32).toString('base64url');
    await asOwner(db.ownerUrl, async (client) => {
      await client.query('insert into tenants (id, google_subject) values ($1, $2)', [
        bare,
        `sub-${bare}`,
      ]);
      await client.query(
        `insert into sessions (id, tenant_id, token_hash, expires_at)
         values ($1, $2, $3, now() + interval '30 days')`,
        [randomUUID(), bare, createHash('sha256').update(token).digest('hex')],
      );
    });
    const fromBareRow = await request(server)
      .get('/settings')
      .set('Cookie', [`__Host-fairy_session=${token}`]);
    expect(fromBareRow.status).toBe(200);
    expect(fromBareRow.body).toEqual({ defaultDurationMinutes: 60, timeZone: 'America/Sao_Paulo' });
  });

  it('PATCH /settings changes only the field sent', async () => {
    const { cookies, tenantId } = await signedIn();

    const duration = await request(server)
      .patch('/settings')
      .set('Cookie', cookies)
      .send({ defaultDurationMinutes: 45 });
    expect(duration.status).toBe(200);
    expect(duration.body).toEqual({ defaultDurationMinutes: 45, timeZone: 'America/Sao_Paulo' });

    const zone = await request(server)
      .patch('/settings')
      .set('Cookie', cookies)
      .send({ timeZone: 'America/Noronha' });
    expect(zone.status).toBe(200);
    expect(zone.body).toEqual({ defaultDurationMinutes: 45, timeZone: 'America/Noronha' });

    const read = await request(server).get('/settings').set('Cookie', cookies);
    expect(read.body).toEqual({ defaultDurationMinutes: 45, timeZone: 'America/Noronha' });
    expect(await storedSettings(tenantId)).toEqual({
      default_duration_minutes: 45,
      time_zone: 'America/Noronha',
    });
  });

  it('PATCH /settings rejects values outside the offered ones and changes nothing', async () => {
    const { cookies, tenantId } = await signedIn();
    const refused: unknown[] = [
      { defaultDurationMinutes: 50 },
      { timeZone: 'Europe/Lisbon' },
      {},
      { defaultDurationMinutes: 60, color: 'red' },
      { defaultDurationMinutes: '60' },
    ];
    for (const body of refused) {
      const response = await request(server)
        .patch('/settings')
        .set('Cookie', cookies)
        .send(body as object);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.body, JSON.stringify(body)).toMatchObject({ type: 'validation_error' });
    }
    expect(await storedSettings(tenantId)).toEqual({
      default_duration_minutes: 60,
      time_zone: 'America/Sao_Paulo',
    });

    const accepted = await request(server)
      .patch('/settings')
      .set('Cookie', cookies)
      .send({ defaultDurationMinutes: 90 });
    expect(accepted.status).toBe(200);
    expect(accepted.body).toEqual({ defaultDurationMinutes: 90, timeZone: 'America/Sao_Paulo' });
  });

  it('workplace and settings routes need a session and answer no-store', async () => {
    const calls = [
      () => request(server).get('/workplaces'),
      () => request(server).post('/workplaces').send({ name: 'X' }),
      () => request(server).get('/settings'),
      () => request(server).patch('/settings').send({ timeZone: 'America/Manaus' }),
    ];
    for (const call of calls) {
      const response = await call();
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ type: 'unauthorized' });
    }

    const { cookies } = await signedIn();
    const signedCalls = [
      () => request(server).get('/workplaces').set('Cookie', cookies),
      () => request(server).post('/workplaces').set('Cookie', cookies).send({ name: 'Y' }),
      () => request(server).get('/settings').set('Cookie', cookies),
      () =>
        request(server)
          .patch('/settings')
          .set('Cookie', cookies)
          .send({ timeZone: 'America/Manaus' }),
    ];
    for (const call of signedCalls) {
      const response = await call();
      expect(response.status).toBeLessThan(300);
      expect(response.headers['cache-control']).toBe('no-store');
    }
  });

  it('workplace and settings mutations refuse a form body', async () => {
    const { cookies, tenantId } = await signedIn();

    const post = await request(server)
      .post('/workplaces')
      .set('Cookie', cookies)
      .type('form')
      .send('name=Planted');
    expect(post.status).toBe(400);

    const patch = await request(server)
      .patch('/settings')
      .set('Cookie', cookies)
      .type('form')
      .send('defaultDurationMinutes=30');
    expect(patch.status).toBe(400);

    expect(await storedNames(tenantId)).toEqual([]);
    expect(await storedSettings(tenantId)).toEqual({
      default_duration_minutes: 60,
      time_zone: 'America/Sao_Paulo',
    });
  });
});
