import pg from 'pg';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import type { Clock } from '../../common/clock.js';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

/** A server clock the test sets; it reads the instant as given, in UTC. */
class SetClock implements Clock {
  at = new Date('2026-12-10T12:00:00Z');
  now(): Date {
    return this.at;
  }
  /** `time` on `day` in São Paulo (UTC-3). */
  set(day: string, time: string): void {
    this.at = new Date(`${day}T${time}:00-03:00`);
  }
}

describe('appointment changes', () => {
  const clock = new SetClock();
  let testApp: TestApp;
  let server: ReturnType<TestApp['app']['getHttpServer']>;

  beforeAll(async () => {
    testApp = await createTestApp({ DATABASE_URL: db.appUrl }, [], undefined, clock);
    server = testApp.app.getHttpServer();
  });

  afterAll(async () => {
    await testApp.close();
  });

  beforeEach(() => {
    // Every date the tests book (early December 2026) is in the past unless a test moves it.
    clock.at = new Date('2026-12-10T12:00:00Z');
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

  interface Stored {
    id: string;
    workplaceId: string;
    patientName: string;
    patientPhone: string | null;
    localDate: string;
    localStart: string;
    durationMinutes: number;
    status: string;
  }

  /** Books through the API, confirmed so it never warns; 60 minutes on 2 December at 14:00. */
  async function seed(who: Dentist, fields: Record<string, unknown> = {}): Promise<Stored> {
    const response = await request(server)
      .post('/appointments')
      .set('Cookie', who.cookies)
      .send({
        submissionId: uuidv7(),
        patientName: 'Fernanda Dias',
        patientPhone: '11900000001',
        workplaceId: who.workplaces[0],
        localDate: '2026-12-02',
        localStart: '14:00',
        durationMinutes: 60,
        overlapConfirmed: true,
        ...fields,
      });
    expect(response.status).toBe(201);
    return (response.body as { appointment: Stored }).appointment;
  }

  /** A full field change of `stored`, overridable field by field. */
  function fields(stored: Stored, overrides: Record<string, unknown> = {}) {
    return {
      patientName: stored.patientName,
      patientPhone: stored.patientPhone,
      workplaceId: stored.workplaceId,
      localDate: stored.localDate,
      localStart: stored.localStart,
      durationMinutes: stored.durationMinutes,
      overlapConfirmed: false,
      ...overrides,
    };
  }

  function patch(who: Dentist, id: string, body: unknown) {
    return request(server)
      .patch(`/appointments/${id}`)
      .set('Cookie', who.cookies)
      .send(body as object);
  }

  function setStatus(who: Dentist, id: string, status: string, overlapConfirmed = false) {
    return patch(who, id, { status, overlapConfirmed });
  }

  function day(who: Dentist, date: string, status?: string) {
    return request(server)
      .get('/appointments')
      .query(status === undefined ? { from: date, to: date } : { from: date, to: date, status })
      .set('Cookie', who.cookies);
  }

  /** The stored row as the owner sees it, every column. */
  async function row(id: string): Promise<Record<string, unknown> | undefined> {
    return asOwner(db.ownerUrl, async (client) => {
      const result = await client.query('select * from appointments where id = $1', [id]);
      return result.rows[0] as Record<string, unknown> | undefined;
    });
  }

  async function archive(who: Dentist, workplaceId: string): Promise<void> {
    const response = await request(server)
      .post(`/workplaces/${workplaceId}/archive`)
      .set('Cookie', who.cookies)
      .send({ confirmed: true });
    expect(response.status).toBe(200);
  }

  it('GET /appointments answers the status and leaves cancelled out unless asked', async () => {
    const who = await dentist();
    const kept = await seed(who, { patientName: 'Ana Souza', localStart: '08:30' });
    const missed = await seed(who, { patientName: 'Carlos Lima', localStart: '10:00' });
    const cancelled = await seed(who, { patientName: 'Juliana Rocha', localStart: '11:30' });
    const late = await seed(who, { patientName: 'Rafael Gomes', localStart: '16:30' });
    expect((await setStatus(who, missed.id, 'missed')).status).toBe(200);
    expect((await setStatus(who, cancelled.id, 'cancelled')).status).toBe(200);
    expect((await setStatus(who, late.id, 'cancelled')).status).toBe(200);

    const listed = await day(who, '2026-12-02');
    expect(listed.status).toBe(200);
    expect(listed.body).toEqual({
      appointments: [
        { ...kept, status: 'scheduled' },
        { ...missed, status: 'missed' },
      ],
    });

    const onlyCancelled = await day(who, '2026-12-02', 'cancelled');
    expect(onlyCancelled.status).toBe(200);
    expect(onlyCancelled.body).toEqual({
      appointments: [
        { ...cancelled, status: 'cancelled' },
        { ...late, status: 'cancelled' },
      ],
    });

    for (const refused of ['missed', 'scheduled', '', 'CANCELLED']) {
      const response = await day(who, '2026-12-02', refused);
      expect(response.status, refused).toBe(400);
      expect(response.body).toMatchObject({ type: 'validation_error' });
    }
  });

  it('PATCH /appointments/:id replaces every field and keeps id, submission, status and creation', async () => {
    const who = await dentist();
    const stored = await seed(who, { patientName: 'Juliana Rocha', localStart: '11:30' });
    const before = await row(stored.id);

    const response = await patch(who, stored.id, {
      patientName: '  Juliana   Rocha Lima ',
      patientPhone: '(21) 3456-7890',
      workplaceId: who.workplaces[1],
      localDate: '2026-12-03',
      localStart: '09:15',
      durationMinutes: 90,
      overlapConfirmed: false,
    });

    expect(response.status).toBe(200);
    const changed = {
      id: stored.id,
      workplaceId: who.workplaces[1],
      patientName: 'Juliana Rocha Lima',
      patientPhone: '2134567890',
      localDate: '2026-12-03',
      localStart: '09:15',
      durationMinutes: 90,
      status: 'scheduled',
    };
    expect(response.body).toEqual({ appointment: changed });
    const after = await row(stored.id);
    expect(after?.submission_id).toBe(before?.submission_id);
    expect(after?.created_at).toEqual(before?.created_at);
    expect(after?.tenant_id).toBe(before?.tenant_id);
    expect((await day(who, '2026-12-03')).body).toEqual({ appointments: [changed] });
    expect((await day(who, '2026-12-02')).body).toEqual({ appointments: [] });

    // A phone can be removed.
    const noPhone = await patch(who, stored.id, fields(changed as Stored, { patientPhone: null }));
    expect(noPhone.status).toBe(200);
    expect(noPhone.body).toMatchObject({ appointment: { patientPhone: null } });
  });

  it('PATCH /appointments/:id warns of overlaps with others, cancelled ignored, missed counted, across midnight', async () => {
    const who = await dentist();
    const moving = await seed(who, { patientName: 'Juliana Rocha', localStart: '11:30' });
    const marcos = await seed(who, {
      patientName: 'Marcos Pereira',
      localStart: '14:00',
      workplaceId: who.workplaces[1],
    });
    const beatriz = await seed(who, { patientName: 'Beatriz Alves', localStart: '13:00' });
    const cancelled = await seed(who, { patientName: 'Rafael Gomes', localStart: '16:30' });
    expect((await setStatus(who, cancelled.id, 'cancelled')).status).toBe(200);
    const missed = await seed(who, { patientName: 'Ana Souza', localStart: '08:30' });
    expect((await setStatus(who, missed.id, 'missed')).status).toBe(200);
    const before = await row(moving.id);

    // 30 minutes later overlaps only its own old time.
    const ownTime = await patch(who, moving.id, fields(moving, { localStart: '12:00' }));
    expect(ownTime.status).toBe(200);
    const moved = (ownTime.body as { appointment: Stored }).appointment;

    // Onto a cancelled appointment's time: no warning.
    const onCancelled = await patch(who, moving.id, fields(moved, { localStart: '16:30' }));
    expect(onCancelled.status).toBe(200);
    const atCancelled = (onCancelled.body as { appointment: Stored }).appointment;

    // Onto a missed appointment's time: the warning, nothing written.
    const savedRow = await row(moving.id);
    const onMissed = await patch(who, moving.id, fields(atCancelled, { localStart: '08:30' }));
    expect(onMissed.status).toBe(409);
    expect(onMissed.body).toEqual({
      type: 'overlap',
      title: expect.any(String) as unknown,
      status: 409,
      collisions: [{ ...missed, status: 'missed' }],
    });
    expect(await row(moving.id)).toEqual(savedRow);

    // Two others at two workplaces, in start order.
    const wide = await patch(
      who,
      moving.id,
      fields(atCancelled, { localStart: '13:30', durationMinutes: 60 }),
    );
    expect(wide.status).toBe(409);
    expect((wide.body as { collisions: Stored[] }).collisions).toEqual([beatriz, marcos]);
    expect(await row(moving.id)).toEqual(savedRow);

    // 23:30 for 60 minutes against 00:00 the next day.
    const midnight = await seed(who, {
      patientName: 'Helena Duarte',
      localDate: '2026-12-03',
      localStart: '00:00',
      durationMinutes: 30,
    });
    const late = await patch(who, moving.id, fields(atCancelled, { localStart: '23:30' }));
    expect(late.status).toBe(409);
    expect(late.body).toMatchObject({ collisions: [{ id: midnight.id }] });

    // Confirmed, it saves over them.
    const confirmed = await patch(
      who,
      moving.id,
      fields(atCancelled, { localStart: '23:30', overlapConfirmed: true }),
    );
    expect(confirmed.status).toBe(200);
    expect(confirmed.body).toMatchObject({ appointment: { localStart: '23:30' } });
    expect(before?.submission_id).toBe((await row(moving.id))?.submission_id);
  });

  it('PATCH /appointments/:id refuses a field change to a cancelled or missed appointment', async () => {
    const who = await dentist();
    for (const status of ['cancelled', 'missed']) {
      const stored = await seed(who, {
        localDate: status === 'missed' ? '2026-12-04' : '2026-12-05',
      });
      expect((await setStatus(who, stored.id, status)).status).toBe(200);
      const before = await row(stored.id);
      const response = await patch(who, stored.id, fields(stored, { patientName: 'Outra Pessoa' }));
      expect(response.status, status).toBe(409);
      expect(response.body).toMatchObject({ type: 'not_scheduled', status: 409 });
      expect(await row(stored.id)).toEqual(before);
    }
  });

  it('an archived workplace is refused for a booking and for a move to it, and kept when already stored', async () => {
    const who = await dentist(['Clínica Bela Vista', 'Odonto Centro', 'Consultório Jardins']);
    const atArchived = await seed(who, { workplaceId: who.workplaces[1], localStart: '09:00' });
    const elsewhere = await seed(who, { workplaceId: who.workplaces[0], localStart: '15:00' });
    await archive(who, who.workplaces[1] ?? '');

    const booking = await request(server).post('/appointments').set('Cookie', who.cookies).send({
      submissionId: uuidv7(),
      patientName: 'Igor Matos',
      patientPhone: null,
      workplaceId: who.workplaces[1],
      localDate: '2026-12-06',
      localStart: '10:00',
      durationMinutes: 60,
      overlapConfirmed: true,
    });
    expect(booking.status).toBe(409);
    expect(booking.body).toMatchObject({ type: 'workplace_archived', status: 409 });
    expect((await day(who, '2026-12-06')).body).toEqual({ appointments: [] });

    const before = await row(elsewhere.id);
    const moveIn = await patch(
      who,
      elsewhere.id,
      fields(elsewhere, { workplaceId: who.workplaces[1] }),
    );
    expect(moveIn.status).toBe(409);
    expect(moveIn.body).toMatchObject({ type: 'workplace_archived' });
    expect(await row(elsewhere.id)).toEqual(before);

    // Kept: moved within its archived place and corrected.
    const kept = await patch(
      who,
      atArchived.id,
      fields(atArchived, { localStart: '10:00', patientName: 'Sônia Prado' }),
    );
    expect(kept.status).toBe(200);
    expect(kept.body).toMatchObject({
      appointment: {
        workplaceId: who.workplaces[1],
        localStart: '10:00',
        patientName: 'Sônia Prado',
      },
    });
    // And moved out of it to an active place.
    const out = await patch(
      who,
      atArchived.id,
      fields((kept.body as { appointment: Stored }).appointment, {
        workplaceId: who.workplaces[2],
      }),
    );
    expect(out.status).toBe(200);
  });

  it('PATCH /appointments/:id refuses a workplace the tenant does not have', async () => {
    const who = await dentist();
    const other = await dentist(['Odonto Norte']);
    const stored = await seed(who);
    const before = await row(stored.id);
    for (const workplaceId of [uuidv7(), other.workplaces[0]]) {
      const response = await patch(who, stored.id, fields(stored, { workplaceId }));
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        type: 'validation_error',
        errors: [{ path: 'workplaceId', code: 'not_found' }],
      });
    }
    expect(await row(stored.id)).toEqual(before);
  });

  it('PATCH /appointments/:id with a status applies only the allowed transitions', async () => {
    const who = await dentist();
    const stored = await seed(who, { localStart: '10:00' });

    const cancelled = await setStatus(who, stored.id, 'cancelled');
    expect(cancelled.status).toBe(200);
    expect(cancelled.body).toEqual({ appointment: { ...stored, status: 'cancelled' } });
    // To the status it has: 200, unchanged.
    const again = await setStatus(who, stored.id, 'cancelled');
    expect(again.status).toBe(200);
    expect(again.body).toEqual({ appointment: { ...stored, status: 'cancelled' } });
    // Cancelled → missed is refused.
    const toMissed = await setStatus(who, stored.id, 'missed');
    expect(toMissed.status).toBe(409);
    expect(toMissed.body).toMatchObject({ type: 'invalid_transition' });
    expect((await row(stored.id))?.status).toBe('cancelled');

    // Cancelled → scheduled warns when the time is taken, and restores once confirmed.
    const taker = await seed(who, { patientName: 'Lúcia Freitas', localStart: '10:30' });
    const restore = await setStatus(who, stored.id, 'scheduled');
    expect(restore.status).toBe(409);
    expect(restore.body).toMatchObject({ type: 'overlap', collisions: [{ id: taker.id }] });
    expect((await row(stored.id))?.status).toBe('cancelled');
    const restored = await setStatus(who, stored.id, 'scheduled', true);
    expect(restored.status).toBe(200);
    expect(restored.body).toEqual({ appointment: { ...stored, status: 'scheduled' } });

    // Scheduled → missed, missed → cancelled refused, missed → scheduled with no warning.
    const missed = await setStatus(who, stored.id, 'missed');
    expect(missed.status).toBe(200);
    expect(missed.body).toEqual({ appointment: { ...stored, status: 'missed' } });
    const toCancelled = await setStatus(who, stored.id, 'cancelled');
    expect(toCancelled.status).toBe(409);
    expect(toCancelled.body).toMatchObject({ type: 'invalid_transition' });
    expect((await row(stored.id))?.status).toBe('missed');
    const back = await setStatus(who, stored.id, 'scheduled');
    expect(back.status).toBe(200);
    expect(back.body).toEqual({ appointment: { ...stored, status: 'scheduled' } });

    // Cancelled → scheduled with a free time: no warning.
    const free = await seed(who, { localDate: '2026-12-07', localStart: '08:00' });
    expect((await setStatus(who, free.id, 'cancelled')).status).toBe(200);
    expect((await setStatus(who, free.id, 'scheduled')).status).toBe(200);
  });

  it("PATCH status missed waits for the start in the tenant's zone", async () => {
    const who = await dentist();
    const stored = await seed(who, { localDate: '2026-12-02', localStart: '10:00' });

    clock.set('2026-12-02', '09:59');
    const early = await setStatus(who, stored.id, 'missed');
    expect(early.status).toBe(409);
    expect(early.body).toMatchObject({ type: 'not_past', status: 409 });
    expect((await row(stored.id))?.status).toBe('scheduled');

    clock.set('2026-12-02', '10:00');
    expect((await setStatus(who, stored.id, 'missed')).status).toBe(200);

    const yesterday = await seed(who, { localDate: '2026-12-02', localStart: '23:30' });
    clock.set('2026-12-03', '00:10');
    expect((await setStatus(who, yesterday.id, 'missed')).status).toBe(200);

    // Manaus is an hour behind São Paulo: 10:30 there is 09:30 for the tenant.
    const manaus = await dentist(['Clínica Norte']);
    expect(
      (
        await request(server)
          .patch('/settings')
          .set('Cookie', manaus.cookies)
          .send({ timeZone: 'America/Manaus' })
      ).status,
    ).toBe(200);
    const there = await seed(manaus, { localDate: '2026-12-02', localStart: '10:00' });
    clock.set('2026-12-02', '10:30');
    const notYet = await setStatus(manaus, there.id, 'missed');
    expect(notYet.status).toBe(409);
    expect(notYet.body).toMatchObject({ type: 'not_past' });
    clock.set('2026-12-02', '11:00');
    expect((await setStatus(manaus, there.id, 'missed')).status).toBe(200);
  });

  it("an unknown or another tenant's id is not found and changes nothing", async () => {
    const who = await dentist();
    const other = await dentist(['Odonto Norte']);
    const theirs = await seed(other, { workplaceId: other.workplaces[0] });
    const theirRow = await row(theirs.id);
    const mine = await seed(who);

    for (const id of [uuidv7(), theirs.id, 'not-a-uuid']) {
      const asFields = await patch(who, id, fields(mine));
      expect(asFields.status, id).toBe(404);
      expect(asFields.body).toMatchObject({ type: 'not_found', status: 404 });
      const asStatus = await setStatus(who, id, 'cancelled');
      expect(asStatus.status, id).toBe(404);
    }
    expect(await row(theirs.id)).toEqual(theirRow);

    const theirPlace = other.workplaces[0] ?? '';
    for (const id of [uuidv7(), theirPlace, 'not-a-uuid']) {
      const response = await request(server)
        .post(`/workplaces/${id}/archive`)
        .set('Cookie', who.cookies)
        .send({ confirmed: true });
      expect(response.status, id).toBe(404);
      expect(response.body).toMatchObject({ type: 'not_found' });
    }
    const listed = await request(server).get('/workplaces').set('Cookie', other.cookies);
    expect(listed.body).toMatchObject({ workplaces: [{ id: theirPlace, archivedAt: null }] });
  });

  it('POST /appointments ignores cancelled appointments and counts missed ones', async () => {
    const who = await dentist();
    const cancelled = await seed(who, { localStart: '10:00' });
    expect((await setStatus(who, cancelled.id, 'cancelled')).status).toBe(200);
    const missed = await seed(who, { localStart: '14:00', workplaceId: who.workplaces[1] });
    expect((await setStatus(who, missed.id, 'missed')).status).toBe(200);

    const book = (localStart: string) =>
      request(server).post('/appointments').set('Cookie', who.cookies).send({
        submissionId: uuidv7(),
        patientName: 'Paulo Mendes',
        patientPhone: null,
        workplaceId: who.workplaces[0],
        localDate: '2026-12-02',
        localStart,
        durationMinutes: 60,
        overlapConfirmed: false,
      });

    const overCancelled = await book('10:00');
    expect(overCancelled.status).toBe(201);
    expect(overCancelled.body).toMatchObject({ appointment: { status: 'scheduled' } });
    const overMissed = await book('14:30');
    expect(overMissed.status).toBe(409);
    expect(overMissed.body).toMatchObject({
      type: 'overlap',
      collisions: [{ id: missed.id, status: 'missed' }],
    });
  });

  it('the second of two saves to one appointment replaces every field', async () => {
    const who = await dentist();
    const stored = await seed(who, { patientName: 'Juliana Rocha', localStart: '11:30' });
    const first = await patch(
      who,
      stored.id,
      fields(stored, { patientName: 'Juliana R.', localStart: '12:00', durationMinutes: 30 }),
    );
    expect(first.status).toBe(200);
    // The second device still holds the form as it was opened.
    const second = await patch(
      who,
      stored.id,
      fields(stored, { patientPhone: '11900000009', workplaceId: who.workplaces[1] }),
    );
    expect(second.status).toBe(200);
    const expected = {
      ...stored,
      patientPhone: '11900000009',
      workplaceId: who.workplaces[1],
    };
    expect(second.body).toEqual({ appointment: expected });
    expect((await day(who, '2026-12-02')).body).toEqual({ appointments: [expected] });
  });

  it('a change logs its id and field names, a status its old and new, an archive its id', async () => {
    const who = await dentist();
    const stored = await seed(who, { localStart: '07:00' });
    const start = testApp.logs().length;

    expect(
      (
        await patch(
          who,
          stored.id,
          fields(stored, { patientName: 'Nome Novo', localStart: '07:30' }),
        )
      ).status,
    ).toBe(200);
    expect((await setStatus(who, stored.id, 'cancelled')).status).toBe(200);
    expect((await setStatus(who, stored.id, 'scheduled')).status).toBe(200);
    const archived = await request(server)
      .post(`/workplaces/${who.workplaces[1] ?? ''}/archive`)
      .set('Cookie', who.cookies)
      .send({ confirmed: true });
    expect(archived.status).toBe(200);

    const events = testApp
      .logs()
      .slice(start)
      .filter((line) => typeof line.msg === 'string' && line.msg !== 'request completed')
      .filter((line) =>
        ['appointment.changed', 'appointment.status', 'workplace.archived'].includes(
          line.msg as string,
        ),
      )
      .map(({ msg, appointmentId, fields: changed, from, to, workplaceId }) => ({
        msg,
        appointmentId,
        fields: changed,
        from,
        to,
        workplaceId,
      }));
    expect(events).toEqual([
      {
        msg: 'appointment.changed',
        appointmentId: stored.id,
        fields: ['patientName', 'localStart'],
        from: undefined,
        to: undefined,
        workplaceId: undefined,
      },
      {
        msg: 'appointment.status',
        appointmentId: stored.id,
        fields: undefined,
        from: 'scheduled',
        to: 'cancelled',
        workplaceId: undefined,
      },
      {
        msg: 'appointment.status',
        appointmentId: stored.id,
        fields: undefined,
        from: 'cancelled',
        to: 'scheduled',
        workplaceId: undefined,
      },
      {
        msg: 'workplace.archived',
        appointmentId: undefined,
        fields: undefined,
        from: undefined,
        to: undefined,
        workplaceId: who.workplaces[1],
      },
    ]);
  });

  it('PATCH /appointments/:id refuses invalid bodies and writes nothing', async () => {
    const who = await dentist();
    const stored = await seed(who);
    const before = await row(stored.id);
    const refused: [string, unknown][] = [
      ['blank name', fields(stored, { patientName: '   ' })],
      ['invisible name', fields(stored, { patientName: '​⁠' })],
      ['81 characters', fields(stored, { patientName: 'a'.repeat(81) })],
      ['short phone', fields(stored, { patientPhone: '1234' })],
      ['start 24:00', fields(stored, { localStart: '24:00' })],
      ['start 9:00', fields(stored, { localStart: '9:00' })],
      ['length 50', fields(stored, { durationMinutes: 50 })],
      ['no date', fields(stored, { localDate: '2026-02-30' })],
      ['workplace not uuid', fields(stored, { workplaceId: 'x' })],
      ['missing field', { ...fields(stored), patientName: undefined }],
      ['fields and status', { ...fields(stored), status: 'cancelled' }],
      ['unknown status', { status: 'deleted', overlapConfirmed: false }],
      ['status without confirmation', { status: 'cancelled' }],
      ['submission id', { ...fields(stored), submissionId: uuidv7() }],
      ['empty body', {}],
    ];
    for (const [label, body] of refused) {
      const response = await patch(who, stored.id, body);
      expect(response.status, label).toBe(400);
      expect(response.body, label).toMatchObject({ type: 'validation_error' });
    }
    expect(await row(stored.id)).toEqual(before);
  });

  it('appointment change and archive routes need a session, answer no-store and refuse a form body', async () => {
    const who = await dentist();
    const stored = await seed(who);
    const place = who.workplaces[1] ?? '';
    const signedOut = [
      await request(server).patch(`/appointments/${stored.id}`).send(fields(stored)),
      await request(server)
        .patch(`/appointments/${stored.id}`)
        .send({ status: 'cancelled', overlapConfirmed: false }),
      await request(server).post(`/workplaces/${place}/archive`).send({ confirmed: true }),
      await request(server).get('/workplaces').query({ archived: 'include' }),
      await request(server)
        .get('/appointments')
        .query({ from: '2026-12-02', to: '2026-12-02', status: 'cancelled' }),
    ];
    for (const response of signedOut) {
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ type: 'unauthorized' });
    }
    expect((await row(stored.id))?.status).toBe('scheduled');

    const signedIn = [
      await patch(who, stored.id, fields(stored)),
      await setStatus(who, stored.id, 'scheduled'),
      await request(server)
        .post(`/workplaces/${place}/archive`)
        .set('Cookie', who.cookies)
        .send({ confirmed: false }),
      await request(server)
        .get('/workplaces')
        .query({ archived: 'include' })
        .set('Cookie', who.cookies),
      await day(who, '2026-12-02', 'cancelled'),
    ];
    for (const response of signedIn) {
      expect(response.headers['cache-control']).toBe('no-store');
    }

    const forms = [
      await request(server)
        .patch(`/appointments/${stored.id}`)
        .set('Cookie', who.cookies)
        .type('form')
        .send({ status: 'cancelled', overlapConfirmed: 'false' }),
      await request(server)
        .post(`/workplaces/${place}/archive`)
        .set('Cookie', who.cookies)
        .type('form')
        .send({ confirmed: 'true' }),
    ];
    for (const response of forms) {
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ type: 'bad_request' });
    }
    // The archive body is a boolean, nothing else.
    const notBoolean = await request(server)
      .post(`/workplaces/${place}/archive`)
      .set('Cookie', who.cookies)
      .send({ confirmed: 'true' });
    expect(notBoolean.status).toBe(400);
    expect(notBoolean.body).toMatchObject({ type: 'validation_error' });
    expect((await row(stored.id))?.status).toBe('scheduled');
    const places = await request(server).get('/workplaces').set('Cookie', who.cookies);
    expect((places.body as { workplaces: unknown[] }).workplaces).toHaveLength(2);
  });

  it('a change waits for a booking holding the tenant lock and sees it', async () => {
    const who = await dentist();
    const moving = await seed(who, { localStart: '09:00' });
    const firstId = uuidv7();
    // A booking's transaction holds the tenant lock, as the API takes it, and inserts.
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

      const racing = patch(who, moving.id, fields(moving, { localStart: '14:30' })).then((r) => r);
      await blockedOnLock();
      await holder.query('commit');

      const response = await racing;
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ type: 'overlap', collisions: [{ id: firstId }] });
    } finally {
      await holder.end();
    }
    expect((await row(moving.id))?.local_start).toBe('09:00:00');
  });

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
});
