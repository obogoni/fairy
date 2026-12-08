import { MeterProvider, MetricReader, type SumMetricData } from '@opentelemetry/sdk-metrics';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

/** Reads metrics on demand instead of pushing them anywhere. */
class TestReader extends MetricReader {
  protected onShutdown(): Promise<void> {
    return Promise.resolve();
  }
  protected onForceFlush(): Promise<void> {
    return Promise.resolve();
  }
}

/** The appointment columns a booking writes, ids and timestamps left out. */
const COLUMNS = `patient_name, patient_phone, to_char(local_date, 'YYYY-MM-DD') as local_date,
  to_char(local_start, 'HH24:MI') as local_start, duration_minutes, status`;

describe('booking origin (Message box, door 1 and door 2)', () => {
  const reader = new TestReader();
  let testApp: TestApp;
  let server: ReturnType<TestApp['app']['getHttpServer']>;

  beforeAll(async () => {
    testApp = await createTestApp(
      { DATABASE_URL: db.appUrl },
      [],
      new MeterProvider({ readers: [reader] }),
    );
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

  async function dentist(names = ['Clínica Bela Vista', 'Odonto Centro']): Promise<Dentist> {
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

  function booking(who: Dentist, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
      submissionId: uuidv7(),
      patientName: 'Pedro Martins',
      patientPhone: '11987654321',
      workplaceId: who.workplaces[1],
      localDate: '2026-12-03',
      localStart: '15:00',
      durationMinutes: 60,
      overlapConfirmed: true,
      ...overrides,
    };
  }

  function book(who: Dentist, body: Record<string, unknown>) {
    return request(server).post('/appointments').set('Cookie', who.cookies).send(body);
  }

  async function rows(tenantId: string): Promise<Record<string, unknown>[]> {
    return asOwner(db.ownerUrl, async (client) => {
      const result = await client.query<Record<string, unknown>>(
        `select ${COLUMNS} from appointments where tenant_id = $1 order by created_at`,
        [tenantId],
      );
      return result.rows;
    });
  }

  /** The bookings counter's value for each attribute set, keyed as JSON. */
  async function counts(): Promise<Record<string, number>> {
    const { resourceMetrics } = await reader.collect();
    const metric = resourceMetrics.scopeMetrics
      .flatMap((scope) => scope.metrics)
      .find((m) => m.descriptor.name === 'fairy.appointment.bookings') as SumMetricData | undefined;
    return Object.fromEntries(
      (metric?.dataPoints ?? []).map((point) => [JSON.stringify(point.attributes), point.value]),
    );
  }

  const FORM = JSON.stringify({ origin: 'form' });
  const EDITED = JSON.stringify({ origin: 'assistant', edited: 'true' });
  const UNEDITED = JSON.stringify({ origin: 'assistant', edited: 'false' });

  /** How much each attribute set grew between two readings. */
  function grew(before: Record<string, number>, after: Record<string, number>) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return Object.fromEntries(
      [...keys]
        .map((key) => [key, (after[key] ?? 0) - (before[key] ?? 0)] as const)
        .filter(([, value]) => value !== 0),
    );
  }

  it('POST /appointments takes origin only as kind assistant with a boolean edited', async () => {
    const who = await dentist();

    expect((await book(who, booking(who, { localStart: '08:00' }))).status).toBe(201);
    expect(
      (
        await book(
          who,
          booking(who, { localStart: '09:00', origin: { kind: 'assistant', edited: false } }),
        )
      ).status,
    ).toBe(201);
    expect(await rows(who.tenantId)).toHaveLength(2);

    const refused = [
      { kind: 'form' },
      { kind: 'assistant' },
      { kind: 'assistant', edited: 'no' },
      { kind: 'assistant', edited: true, x: 1 },
    ];
    for (const origin of refused) {
      const response = await book(who, booking(who, { localStart: '10:00', origin }));
      expect(response.status, JSON.stringify(origin)).toBe(400);
      expect((response.body as { type: string }).type).toBe('validation_error');
    }
    expect(await rows(who.tenantId)).toHaveLength(2);
  });

  it('origin is never stored, echoed or logged', async () => {
    const plain = await dentist();
    const marked = await dentist();
    const logged = testApp.logs().length;

    const without = await book(plain, booking(plain));
    const withOrigin = await book(
      marked,
      booking(marked, { origin: { kind: 'assistant', edited: true } }),
    );

    expect(without.status).toBe(201);
    expect(withOrigin.status).toBe(201);
    const strip = (body: unknown) => {
      const { appointment } = body as { appointment: Record<string, unknown> };
      return { ...appointment, id: undefined, workplaceId: undefined };
    };
    expect(Object.keys(withOrigin.body as object)).toEqual(['appointment']);
    expect(strip(withOrigin.body)).toEqual(strip(without.body));
    expect(await rows(marked.tenantId)).toEqual(await rows(plain.tenantId));
    const columns = await asOwner(db.ownerUrl, async (client) => {
      const result = await client.query<{ column_name: string }>(
        `select column_name from information_schema.columns where table_name = 'appointments'`,
      );
      return result.rows.map((row) => row.column_name);
    });
    expect(columns.filter((name) => /origin|edited|assistant/.test(name))).toEqual([]);

    const lines = testApp
      .logs()
      .slice(logged)
      .map((line) => JSON.stringify(line));
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line).not.toMatch(/origin|assistant|edited/);
    }
  });

  it('fairy.appointment.bookings counts each 201 by origin and edited', async () => {
    const who = await dentist();
    const before = await counts();

    expect((await book(who, booking(who, { localStart: '08:00' }))).status).toBe(201);
    expect(
      (
        await book(
          who,
          booking(who, { localStart: '09:00', origin: { kind: 'assistant', edited: false } }),
        )
      ).status,
    ).toBe(201);
    expect(
      (
        await book(
          who,
          booking(who, { localStart: '10:00', origin: { kind: 'assistant', edited: true } }),
        )
      ).status,
    ).toBe(201);
    const twice = booking(who, {
      localStart: '11:00',
      origin: { kind: 'assistant', edited: false },
    });
    expect((await book(who, twice)).status).toBe(201);
    expect((await book(who, twice)).status).toBe(200);

    expect(grew(before, await counts())).toEqual({ [FORM]: 1, [UNEDITED]: 2, [EDITED]: 1 });
  });

  it('a repeat, a refusal, an overlap or no session counts nothing', async () => {
    const who = await dentist();
    const first = booking(who, { localStart: '14:00' });
    expect((await book(who, first)).status).toBe(201);
    const before = await counts();

    const origin = { kind: 'assistant', edited: false };
    expect((await book(who, { ...first, origin })).status).toBe(200);
    expect((await book(who, booking(who, { origin: { kind: 'form' } }))).status).toBe(400);
    expect((await book(who, booking(who, { patientName: '   ', origin }))).status).toBe(400);
    const overlap = await book(
      who,
      booking(who, { localStart: '14:30', overlapConfirmed: false, origin }),
    );
    expect(overlap.status).toBe(409);
    const anonymous = await request(server).post('/appointments').send(booking(who, { origin }));
    expect(anonymous.status).toBe(401);

    expect(grew(before, await counts())).toEqual({});
  });

  it("origin does not change how another tenant's workplace is refused", async () => {
    const who = await dentist();
    const other = await dentist(['Consultório Jardins']);
    const before = await counts();

    const foreign = { workplaceId: other.workplaces[0] };
    const without = await book(who, booking(who, foreign));
    const withOrigin = await book(
      who,
      booking(who, { ...foreign, origin: { kind: 'assistant', edited: false } }),
    );

    expect(without.status).toBe(400);
    expect(withOrigin.status).toBe(400);
    expect(withOrigin.body).toEqual(without.body);
    expect((withOrigin.body as { errors: unknown }).errors).toEqual([
      { path: 'workplaceId', code: 'not_found' },
    ]);
    expect(await rows(who.tenantId)).toEqual([]);
    expect(await rows(other.tenantId)).toEqual([]);
    expect(grew(before, await counts())).toEqual({});
  });
});
