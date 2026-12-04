import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

describe('appointments', () => {
  let testApp: TestApp;
  let server: ReturnType<TestApp['app']['getHttpServer']>;

  beforeAll(async () => {
    testApp = await createTestApp({ DATABASE_URL: db.appUrl });
    server = testApp.app.getHttpServer();
  });

  afterAll(async () => {
    await testApp.close();
  });

  interface Dentist {
    cookies: string[];
    tenantId: string;
    workplaces: string[];
  }

  /** An invited dentist signed in once, with the named workplaces added in order. */
  async function dentist(names = ['Clínica Bela Vista', 'Consultório Jardins']): Promise<Dentist> {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const run = await signIn(server, identity);
    const session = await request(server).get('/session').set('Cookie', run.cookies);
    const workplaces: string[] = [];
    for (const name of names) {
      const added = await request(server)
        .post('/workplaces')
        .set('Cookie', run.cookies)
        .send({ name });
      workplaces.push((added.body as { id: string }).id);
    }
    return {
      cookies: run.cookies,
      tenantId: (session.body as { tenantId: string }).tenantId,
      workplaces,
    };
  }

  /** A valid booking at the dentist's first workplace, overridable field by field. */
  function booking(who: Dentist, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
      submissionId: uuidv7(),
      patientName: 'Fernanda Dias',
      patientPhone: '(11) 90000-0001',
      workplaceId: who.workplaces[0],
      localDate: '2026-12-02',
      localStart: '14:00',
      durationMinutes: 60,
      overlapConfirmed: false,
      ...overrides,
    };
  }

  function book(who: Dentist, body: unknown) {
    return request(server)
      .post('/appointments')
      .set('Cookie', who.cookies)
      .send(body as object);
  }

  function range(who: Dentist, query: Record<string, string>) {
    return request(server).get('/appointments').query(query).set('Cookie', who.cookies);
  }

  async function storedCount(tenantId: string): Promise<number> {
    return asOwner(db.ownerUrl, async (client) => {
      const result = await client.query<{ count: string }>(
        'select count(*) from appointments where tenant_id = $1',
        [tenantId],
      );
      return Number(result.rows[0]?.count);
    });
  }

  /** Waits until some connection to the test database is waiting on a lock: the API's call. */
  async function blockedOnLock(): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt++) {
      const waiting = await asOwner(db.ownerUrl, async (client) => {
        const result = await client.query<{ count: string }>(
          `select count(*) from pg_stat_activity
           where datname = current_database() and wait_event_type = 'Lock'`,
        );
        return Number(result.rows[0]?.count);
      });
      if (waiting > 0) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error('The API call never waited on the lock');
  }

  it('POST /appointments stores a new booking with its name normalised', async () => {
    const who = await dentist();
    const body = booking(who, {
      patientName: '  Fernanda   Dias ',
      patientPhone: '(11) 98765-4321',
      localStart: '14:30',
      durationMinutes: 90,
    });

    const response = await book(who, body);

    expect(response.status).toBe(201);
    const expected = {
      id: expect.stringMatching(/^[0-9a-f-]{36}$/) as unknown,
      workplaceId: who.workplaces[0],
      patientName: 'Fernanda Dias',
      patientPhone: '11987654321',
      localDate: '2026-12-02',
      localStart: '14:30',
      durationMinutes: 90,
      status: 'scheduled',
    };
    expect(response.body).toEqual({ appointment: expected });
    expect(await storedCount(who.tenantId)).toBe(1);

    const listed = await range(who, { from: '2026-12-02', to: '2026-12-02' });
    expect(listed.status).toBe(200);
    expect(listed.body).toEqual({
      appointments: [
        { ...expected, id: (response.body as { appointment: { id: string } }).appointment.id },
      ],
    });
  });

  it('POST /appointments refuses invalid bodies and stores nothing', async () => {
    const who = await dentist();
    const refused: [string, Record<string, unknown>][] = [
      ['blank name', { patientName: '   ' }],
      ['81 characters', { patientName: 'a'.repeat(81) }],
      ['30 February', { localDate: '2026-02-30' }],
      ['24:00', { localStart: '24:00' }],
      ['seconds', { localStart: '14:30:15' }],
      ['50 minutes', { durationMinutes: 50 }],
      ['submission not a UUID', { submissionId: 'form-1' }],
      ['unknown field', { status: 'scheduled' }],
      ['phone without area code', { patientPhone: '98765-4321' }],
    ];
    for (const [label, overrides] of refused) {
      const response = await book(who, booking(who, overrides));
      expect(response.status, label).toBe(400);
      expect(response.body, label).toMatchObject({ type: 'validation_error' });
    }
    const missingConfirmation = booking(who);
    delete missingConfirmation.overlapConfirmed;
    const noConfirmation = await book(who, missingConfirmation);
    expect(noConfirmation.status).toBe(400);
    expect(noConfirmation.body).toMatchObject({ type: 'validation_error' });
    expect(await storedCount(who.tenantId)).toBe(0);

    const eighty = await book(who, booking(who, { patientName: 'b'.repeat(80) }));
    expect(eighty.status).toBe(201);

    const emptyPhone = await book(who, booking(who, { patientPhone: '', localDate: '2026-12-03' }));
    expect(emptyPhone.status).toBe(201);
    expect(emptyPhone.body).toMatchObject({ appointment: { patientPhone: null } });

    const noPhone = booking(who, { localDate: '2026-12-04' });
    delete noPhone.patientPhone;
    const absent = await book(who, noPhone);
    expect(absent.status).toBe(201);
    expect(absent.body).toMatchObject({ appointment: { patientPhone: null } });
  });

  it('POST /appointments refuses a workplace the tenant does not have', async () => {
    const who = await dentist();
    const other = await dentist(['Odonto Centro']);

    for (const workplaceId of [other.workplaces[0], randomUUID()]) {
      const response = await book(who, booking(who, { workplaceId }));
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        type: 'validation_error',
        errors: [{ path: 'workplaceId', code: 'not_found' }],
      });
    }
    expect(await storedCount(who.tenantId)).toBe(0);
  });

  it('POST /appointments answers a repeated submission with the stored appointment', async () => {
    const who = await dentist();
    const first = booking(who);

    const created = await book(who, first);
    expect(created.status).toBe(201);
    const stored = (created.body as { appointment: Record<string, unknown> }).appointment;

    const same = await book(who, first);
    expect(same.status).toBe(200);
    expect(same.body).toEqual({ appointment: stored });

    const edited = await book(who, { ...first, patientName: 'Outra Pessoa', localStart: '09:00' });
    expect(edited.status).toBe(200);
    expect(edited.body).toEqual({ appointment: stored });

    // A different booking at the same time, then a repeat of the first that would overlap it.
    const overlapping = await book(who, booking(who, { overlapConfirmed: true }));
    expect(overlapping.status).toBe(201);
    const repeat = await book(who, first);
    expect(repeat.status).toBe(200);
    expect(repeat.body).toEqual({ appointment: stored });
    expect(await storedCount(who.tenantId)).toBe(2);

    // Another tenant using the same submission id books its own appointment.
    const other = await dentist(['Odonto Centro']);
    const theirs = await book(other, { ...first, workplaceId: other.workplaces[0] });
    expect(theirs.status).toBe(201);
    expect(await storedCount(other.tenantId)).toBe(1);
  });

  it('a submission racing itself creates one appointment', async () => {
    const who = await dentist();
    const body = booking(who);
    const heldId = uuidv7();
    // The first send's insert is held open in its own transaction while the API repeats it.
    const holder = new pg.Client({ connectionString: db.appUrl });
    await holder.connect();
    try {
      await holder.query('begin');
      await holder.query("select set_config('app.tenant_id', $1, true)", [who.tenantId]);
      await holder.query(
        `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
           local_date, local_start, duration_minutes)
         values ($1, $2, $3, $4, 'Fernanda Dias', '2026-12-02', '14:00', 60)`,
        [heldId, who.tenantId, body.submissionId, who.workplaces[0]],
      );

      const racing = book(who, body).then((response) => response);
      await blockedOnLock();
      await holder.query('commit');

      const response = await racing;
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ appointment: { id: heldId } });
    } finally {
      await holder.end();
    }
    expect(await storedCount(who.tenantId)).toBe(1);

    // Two API calls at once with one submission id.
    const twin = booking(who, { localDate: '2026-12-09' });
    const [a, b] = await Promise.all([book(who, twin), book(who, twin)]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    const ids = [a, b].map((r) => (r.body as { appointment: { id: string } }).appointment.id);
    expect(ids[0]).toBe(ids[1]);
    expect(await storedCount(who.tenantId)).toBe(2);
  });

  it('two different bookings at once: the second sees the first', async () => {
    const who = await dentist();
    const firstId = uuidv7();
    // Another booking's transaction holds the tenant lock, as the API takes it, and inserts.
    const holder = new pg.Client({ connectionString: db.appUrl });
    await holder.connect();
    try {
      await holder.query('begin');
      await holder.query("select set_config('app.tenant_id', $1, true)", [who.tenantId]);
      await holder.query('select 1 from tenants where id = app_tenant_id() for no key update');
      await holder.query(
        `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
           local_date, local_start, duration_minutes)
         values ($1, $2, $3, $4, 'Marcos Pereira', '2026-12-02', '14:00', 60)`,
        [firstId, who.tenantId, uuidv7(), who.workplaces[1]],
      );

      const racing = book(who, booking(who, { localStart: '14:30' })).then((r) => r);
      await blockedOnLock();
      await holder.query('commit');

      const response = await racing;
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ type: 'overlap', collisions: [{ id: firstId }] });
    } finally {
      await holder.end();
    }
    expect(await storedCount(who.tenantId)).toBe(1);
  });

  it('a booking in progress does not hold up a sign-in', async () => {
    const who = await dentist();
    // The booking's workplace row is locked elsewhere, so the API's booking takes the tenant lock
    // and then waits inside its transaction, at its insert's reference to the workplace. Nothing
    // here touches the tenant row itself.
    const holder = new pg.Client({ connectionString: db.ownerUrl });
    await holder.connect();
    try {
      await holder.query('begin');
      await holder.query('select 1 from workplaces where id = $1 for update', [who.workplaces[0]]);
      const racing = book(who, booking(who)).then((response) => response);
      await blockedOnLock();

      // While that booking holds the tenant lock, a sign-in's session insert must not wait.
      await asOwner(db.ownerUrl, async (client) => {
        await client.query('begin');
        await client.query("set local lock_timeout = '1s'");
        await client.query(
          `insert into sessions (id, tenant_id, token_hash, expires_at)
           values ($1, $2, $3, now() + interval '30 days')`,
          [uuidv7(), who.tenantId, 'a'.repeat(64)],
        );
        await client.query('rollback');
      });

      await holder.query('rollback');
      expect((await racing).status).toBe(201);
    } finally {
      await holder.end();
    }
  });

  it('POST /appointments warns of overlaps at any workplace and across midnight', async () => {
    const who = await dentist();
    const existing = await book(who, booking(who, { patientName: 'Marcos Pereira' }));
    const marcos = (existing.body as { appointment: Record<string, unknown> }).appointment;

    const inside = await book(who, booking(who, { localStart: '14:30' }));
    expect(inside.status).toBe(409);
    expect(inside.body).toEqual({
      type: 'overlap',
      title: expect.any(String) as unknown,
      status: 409,
      collisions: [marcos],
    });

    const otherWorkplace = await book(
      who,
      booking(who, { workplaceId: who.workplaces[1], localStart: '14:00' }),
    );
    expect(otherWorkplace.status).toBe(409);
    expect(await storedCount(who.tenantId)).toBe(1);

    const touching = await book(who, booking(who, { localStart: '15:00', durationMinutes: 30 }));
    expect(touching.status).toBe(201);
    const before = await book(who, booking(who, { localStart: '13:00', durationMinutes: 60 }));
    expect(before.status).toBe(201);

    // Two collisions come in start order: 13:00 then 14:00.
    const wide = await book(who, booking(who, { localStart: '13:30', durationMinutes: 60 }));
    expect(wide.status).toBe(409);
    const collided = (wide.body as { collisions: { localStart: string }[] }).collisions;
    expect(collided.map((c) => c.localStart)).toEqual(['13:00', '14:00']);

    const late = await book(
      who,
      booking(who, { localDate: '2026-12-02', localStart: '23:30', durationMinutes: 90 }),
    );
    expect(late.status).toBe(201);
    const afterMidnight = await book(
      who,
      booking(who, { localDate: '2026-12-03', localStart: '00:30', durationMinutes: 30 }),
    );
    expect(afterMidnight.status).toBe(409);
    expect(afterMidnight.body).toMatchObject({
      collisions: [{ localDate: '2026-12-02', localStart: '23:30' }],
    });

    const confirmed = await book(
      who,
      booking(who, { localStart: '14:30', overlapConfirmed: true }),
    );
    expect(confirmed.status).toBe(201);

    const other = await dentist(['Odonto Centro']);
    const theirs = await book(other, booking(other, { localStart: '14:00' }));
    expect(theirs.status).toBe(201);
  });

  it("GET /appointments returns the tenant's range in date and start order", async () => {
    const who = await dentist();
    const other = await dentist(['Odonto Centro']);
    const add = (localDate: string, localStart: string, patientName: string) =>
      book(who, booking(who, { localDate, localStart, patientName, overlapConfirmed: true }));
    await add('2026-12-03', '08:00', 'Tiago Nunes');
    await add('2026-12-02', '15:30', 'Beatriz Alves');
    // Two at the same date and start: the one created first comes first, whatever the ids say.
    // Ana's id is older but she was created an hour after Carlos.
    const [anaId, carlosId] = [uuidv7(), uuidv7()];
    await asOwner(db.ownerUrl, async (client) => {
      for (const [id, name, created] of [
        [anaId, 'Ana Souza', "now() + interval '1 hour'"],
        [carlosId, 'Carlos Lima', 'now()'],
      ] as const) {
        await client.query(
          `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
             local_date, local_start, duration_minutes, created_at)
           values ($1, $2, $3, $4, $5, '2026-12-02', '08:30', 60, ${created})`,
          [id, who.tenantId, uuidv7(), who.workplaces[0], name],
        );
      }
    });
    await add('2026-12-01', '10:00', 'Paulo Mendes');
    await book(other, booking(other, { localDate: '2026-12-02', patientName: 'Igor Matos' }));

    const day = await range(who, { from: '2026-12-02', to: '2026-12-02' });
    expect(day.status).toBe(200);
    const names = (day.body as { appointments: { patientName: string }[] }).appointments.map(
      (a) => a.patientName,
    );
    expect(names).toEqual(['Carlos Lima', 'Ana Souza', 'Beatriz Alves']);

    const span = await range(who, { from: '2026-12-01', to: '2026-12-03' });
    const spanNames = (span.body as { appointments: { patientName: string }[] }).appointments.map(
      (a) => a.patientName,
    );
    expect(spanNames).toEqual([
      'Paulo Mendes',
      'Carlos Lima',
      'Ana Souza',
      'Beatriz Alves',
      'Tiago Nunes',
    ]);

    const accepted = await range(who, { from: '2026-12-01', to: '2027-01-11' });
    expect(accepted.status, '42 days').toBe(200);
    const refused: [string, Record<string, string>][] = [
      ['reversed', { from: '2026-12-03', to: '2026-12-02' }],
      ['43 days', { from: '2026-12-01', to: '2027-01-12' }],
      ['missing to', { from: '2026-12-01' }],
      ['month 13', { from: '2026-13-01', to: '2026-13-01' }],
    ];
    for (const [label, query] of refused) {
      const response = await range(who, query);
      expect(response.status, label).toBe(400);
      expect(response.body, label).toMatchObject({ type: 'validation_error' });
    }
  });

  it("the agenda's reads, 42 days and one week, return only the caller's appointments", async () => {
    const who = await dentist();
    const other = await dentist(['Odonto Centro']);
    const add = (as: Dentist, localDate: string, patientName: string) =>
      book(as, booking(as, { localDate, patientName, overlapConfirmed: true }));
    // Both tenants book the same days: yesterday, today, in this week, and 40 days ahead.
    for (const [localDate, mine, theirs] of [
      ['2026-12-01', 'Paulo Mendes', 'Igor Matos'],
      ['2026-12-02', 'Ana Souza', 'Bruno Outro'],
      ['2026-12-05', 'Clara Ribeiro', 'Sônia Prado'],
      ['2027-01-11', 'Tiago Nunes', 'Rafael Gomes'],
    ] as const) {
      expect((await add(who, localDate, mine)).status).toBe(201);
      expect((await add(other, localDate, theirs)).status).toBe(201);
    }
    const names = (response: { body: unknown }) =>
      (response.body as { appointments: { patientName: string }[] }).appointments.map(
        (a) => a.patientName,
      );

    // Hoje on 2 December 2026: yesterday to 40 days ahead.
    const hoje = await range(who, { from: '2026-12-01', to: '2027-01-11' });
    expect(hoje.status).toBe(200);
    expect(names(hoje)).toEqual(['Paulo Mendes', 'Ana Souza', 'Clara Ribeiro', 'Tiago Nunes']);
    // Semana: Monday 30 November to Sunday 6 December.
    const week = await range(who, { from: '2026-11-30', to: '2026-12-06' });
    expect(week.status).toBe(200);
    expect(names(week)).toEqual(['Paulo Mendes', 'Ana Souza', 'Clara Ribeiro']);

    expect(names(await range(other, { from: '2026-12-01', to: '2027-01-11' }))).toEqual([
      'Igor Matos',
      'Bruno Outro',
      'Sônia Prado',
      'Rafael Gomes',
    ]);
    expect(names(await range(other, { from: '2026-11-30', to: '2026-12-06' }))).toEqual([
      'Igor Matos',
      'Bruno Outro',
      'Sônia Prado',
    ]);
  });

  it('appointment routes need a session and answer no-store', async () => {
    const who = await dentist();
    const signedOut = [
      await request(server).get('/appointments').query({ from: '2026-12-02', to: '2026-12-02' }),
      await request(server).post('/appointments').send(booking(who)),
    ];
    for (const response of signedOut) {
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ type: 'unauthorized' });
    }
    const signedIn = [
      await range(who, { from: '2026-12-02', to: '2026-12-02' }),
      await book(who, booking(who)),
    ];
    for (const response of signedIn) {
      expect(response.headers['cache-control']).toBe('no-store');
    }
  });

  it('names with control characters are stored without them', async () => {
    const who = await dentist();

    const withNul = await book(who, booking(who, { patientName: 'Ana\u0000 Souza' }));
    expect(withNul.status).toBe(201);
    expect(withNul.body).toMatchObject({ appointment: { patientName: 'Ana Souza' } });

    const onlyControls = await book(
      who,
      booking(who, { patientName: '\u0000\u0007', localDate: '2026-12-05' }),
    );
    expect(onlyControls.status).toBe(400);
    expect(onlyControls.body).toMatchObject({ type: 'validation_error' });

    const workplace = await request(server)
      .post('/workplaces')
      .set('Cookie', who.cookies)
      .send({ name: 'Odonto\u0000 Norte' });
    expect(workplace.status).toBe(201);
    expect(workplace.body).toMatchObject({ name: 'Odonto Norte' });
    expect(await storedCount(who.tenantId)).toBe(1);
  });

  it('POST /appointments refuses a form body', async () => {
    const who = await dentist();
    const response = await request(server)
      .post('/appointments')
      .set('Cookie', who.cookies)
      .type('form')
      .send(booking(who) as Record<string, string>);
    expect(response.status).toBe(400);
    expect(await storedCount(who.tenantId)).toBe(0);
  });
});
