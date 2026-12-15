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

describe('change origin (Move and cancel)', () => {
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

  /** The changes counter's value for each attribute set, keyed as JSON. */
  async function counts(): Promise<Record<string, number>> {
    const { resourceMetrics } = await reader.collect();
    const metric = resourceMetrics.scopeMetrics
      .flatMap((scope) => scope.metrics)
      .find((m) => m.descriptor.name === 'fairy.appointment.changes') as SumMetricData | undefined;
    return Object.fromEntries(
      (metric?.dataPoints ?? []).map((point) => [JSON.stringify(point.attributes), point.value]),
    );
  }

  const key = (attributes: Record<string, string>) => JSON.stringify(attributes);

  /** How much each attribute set grew between two readings. */
  function grew(before: Record<string, number>, after: Record<string, number>) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return Object.fromEntries(
      [...keys]
        .map((key) => [key, (after[key] ?? 0) - (before[key] ?? 0)] as const)
        .filter(([, value]) => value !== 0),
    );
  }

  /** Books one appointment and returns its id. */
  async function stored(who: Dentist, overrides: Record<string, unknown> = {}): Promise<string> {
    const saved = await book(who, booking(who, overrides));
    expect(saved.status).toBe(201);
    return (saved.body as { appointment: { id: string } }).appointment.id;
  }

  function patch(who: Dentist, id: string, body: Record<string, unknown>) {
    return request(server).patch(`/appointments/${id}`).set('Cookie', who.cookies).send(body);
  }

  /** Every field of the edit form, moved to Friday 4 December at 11:30. */
  function moved(who: Dentist, extra: Record<string, unknown> = {}): Record<string, unknown> {
    return {
      patientName: 'Pedro Martins',
      patientPhone: '11987654321',
      workplaceId: who.workplaces[1],
      localDate: '2026-12-04',
      localStart: '11:30',
      durationMinutes: 60,
      overlapConfirmed: true,
      ...extra,
    };
  }

  it('MC-21 PATCH takes origin with every field or with a status, never stores it, and refuses a malformed one', async () => {
    const who = await dentist();
    const id = await stored(who);

    const edit = await patch(who, id, moved(who, { origin: { kind: 'assistant', edited: true } }));
    expect(edit.status).toBe(200);
    expect(await rows(who.tenantId)).toEqual([
      {
        patient_name: 'Pedro Martins',
        patient_phone: '11987654321',
        local_date: '2026-12-04',
        local_start: '11:30',
        duration_minutes: 60,
        status: 'scheduled',
      },
    ]);

    for (const origin of [
      { kind: 'form', edited: false },
      { kind: 'assistant', edited: 'yes' },
      { kind: 'assistant' },
      { kind: 'assistant', edited: false, proposal: 'x' },
      'assistant',
    ]) {
      const refused = await patch(who, id, moved(who, { localStart: '16:00', origin }));
      expect(refused.status, JSON.stringify(origin)).toBe(400);
      expect((refused.body as { type: string }).type).toBe('validation_error');
      const status = await patch(who, id, { status: 'cancelled', overlapConfirmed: false, origin });
      expect(status.status, JSON.stringify(origin)).toBe(400);
    }
    expect((await rows(who.tenantId))[0]).toMatchObject({
      local_start: '11:30',
      status: 'scheduled',
    });

    const cancel = await patch(who, id, {
      status: 'cancelled',
      overlapConfirmed: false,
      origin: { kind: 'assistant', edited: false },
    });
    expect(cancel.status).toBe(200);
    expect((await rows(who.tenantId))[0]).toMatchObject({ status: 'cancelled' });

    const columns = await asOwner(db.ownerUrl, async (client) => {
      const result = await client.query<{ name: string }>(
        `select column_name as name from information_schema.columns where table_name = 'appointments'`,
      );
      return result.rows.map((row) => row.name);
    });
    expect(columns.filter((name) => name.includes('origin') || name.includes('edited'))).toEqual(
      [],
    );
  });

  it('MC-22 counts saved edits and real cancels by origin and edited, and nothing else', async () => {
    const who = await dentist();
    const a = await stored(who, { localStart: '08:00' });
    const b = await stored(who, { localStart: '09:00' });
    const c = await stored(who, { localStart: '10:00' });

    let before = await counts();
    expect((await patch(who, a, moved(who, { localStart: '13:00' }))).status).toBe(200);
    expect(grew(before, await counts())).toEqual({ [key({ change: 'edit', origin: 'form' })]: 1 });

    before = await counts();
    await patch(
      who,
      a,
      moved(who, { localStart: '13:30', origin: { kind: 'assistant', edited: true } }),
    );
    await patch(
      who,
      b,
      moved(who, { localStart: '14:00', origin: { kind: 'assistant', edited: false } }),
    );
    expect(grew(before, await counts())).toEqual({
      [key({ change: 'edit', origin: 'assistant', edited: 'true' })]: 1,
      [key({ change: 'edit', origin: 'assistant', edited: 'false' })]: 1,
    });

    const cancel = { status: 'cancelled', overlapConfirmed: false };
    before = await counts();
    expect(
      (await patch(who, a, { ...cancel, origin: { kind: 'assistant', edited: false } })).status,
    ).toBe(200);
    expect((await patch(who, b, cancel)).status).toBe(200);
    expect(grew(before, await counts())).toEqual({
      [key({ change: 'cancel', origin: 'assistant', edited: 'false' })]: 1,
      [key({ change: 'cancel', origin: 'form' })]: 1,
    });

    before = await counts();
    // A resent cancel, an undo, a missed mark, an edit refused and a malformed body add nothing.
    expect(
      (await patch(who, a, { ...cancel, origin: { kind: 'assistant', edited: false } })).status,
    ).toBe(200);
    expect((await patch(who, b, { status: 'scheduled', overlapConfirmed: true })).status).toBe(200);
    expect((await patch(who, c, { status: 'missed', overlapConfirmed: false })).status).toBe(200);
    expect((await patch(who, a, moved(who))).status).toBe(409);
    expect((await patch(who, c, moved(who, { durationMinutes: 61 }))).status).toBe(400);
    expect(grew(before, await counts())).toEqual({});
  });
});
