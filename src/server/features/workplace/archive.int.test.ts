import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import type { Clock } from '../../common/clock.js';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

class SetClock implements Clock {
  at = new Date('2026-12-02T12:00:00-03:00');
  now(): Date {
    return this.at;
  }
  /** `time` on `day` in São Paulo (UTC-3). */
  set(day: string, time: string): void {
    this.at = new Date(`${day}T${time}:00-03:00`);
  }
}

interface Place {
  id: string;
  name: string;
  position: number;
  archivedAt: string | null;
}

describe('archived workplaces', () => {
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
    clock.set('2026-12-02', '12:00');
  });

  async function signedIn(names: string[]) {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const run = await signIn(server, identity);
    const places: Place[] = [];
    for (const name of names) {
      const added = await request(server)
        .post('/workplaces')
        .set('Cookie', run.cookies)
        .send({ name });
      expect(added.status).toBe(201);
      places.push(added.body as Place);
    }
    return { cookies: run.cookies, places };
  }

  function archive(cookies: string[], id: string, confirmed: boolean) {
    return request(server)
      .post(`/workplaces/${id}/archive`)
      .set('Cookie', cookies)
      .send({ confirmed });
  }

  function list(cookies: string[], query: Record<string, string> = {}) {
    return request(server).get('/workplaces').query(query).set('Cookie', cookies);
  }

  async function book(
    cookies: string[],
    workplaceId: string,
    localDate: string,
    localStart: string,
  ): Promise<string> {
    const response = await request(server).post('/appointments').set('Cookie', cookies).send({
      submissionId: uuidv7(),
      patientName: 'Igor Matos',
      patientPhone: null,
      workplaceId,
      localDate,
      localStart,
      durationMinutes: 30,
      overlapConfirmed: true,
    });
    expect(response.status).toBe(201);
    return (response.body as { appointment: { id: string } }).appointment.id;
  }

  async function archivedAt(id: string): Promise<unknown> {
    return asOwner(db.ownerUrl, async (client) => {
      const result = await client.query('select archived_at from workplaces where id = $1', [id]);
      return (result.rows[0] as { archived_at: unknown } | undefined)?.archived_at;
    });
  }

  it('GET /workplaces lists the active places, and every place with archived=include', async () => {
    const who = await signedIn(['Clínica Bela Vista', 'Odonto Centro', 'Consultório Jardins']);
    const [bela, odonto, jardins] = who.places;
    expect(who.places.map((place) => place.archivedAt)).toEqual([null, null, null]);
    expect((await archive(who.cookies, odonto?.id ?? '', true)).status).toBe(200);

    const active = await list(who.cookies);
    expect(active.status).toBe(200);
    expect(active.body).toEqual({
      workplaces: [
        { id: bela?.id, name: 'Clínica Bela Vista', position: 1, archivedAt: null },
        { id: jardins?.id, name: 'Consultório Jardins', position: 3, archivedAt: null },
      ],
    });

    const every = await list(who.cookies, { archived: 'include' });
    expect(every.status).toBe(200);
    const places = (every.body as { workplaces: Place[] }).workplaces;
    expect(places.map(({ name, position }) => ({ name, position }))).toEqual([
      { name: 'Clínica Bela Vista', position: 1 },
      { name: 'Odonto Centro', position: 2 },
      { name: 'Consultório Jardins', position: 3 },
    ]);
    expect(places[0]?.archivedAt).toBeNull();
    expect(places[2]?.archivedAt).toBeNull();
    const stamp = places[1]?.archivedAt ?? '';
    expect(stamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(new Date(stamp).getTime()).toBe(
      ((await archivedAt(odonto?.id ?? '')) as Date).getTime(),
    );

    for (const refused of ['only', 'exclude', '', 'INCLUDE']) {
      const response = await list(who.cookies, { archived: refused });
      expect(response.status, refused).toBe(400);
      expect(response.body).toMatchObject({ type: 'validation_error' });
    }
  });

  it('POST /workplaces/:id/archive counts the future appointments and archives only when confirmed', async () => {
    const who = await signedIn(['Clínica Bela Vista', 'Odonto Centro']);
    const [bela, odonto] = who.places;
    const place = odonto?.id ?? '';
    // Today, 2 December, at 14:00; and things that never count.
    const today = await book(who.cookies, place, '2026-12-02', '14:00');
    await book(who.cookies, place, '2026-12-01', '09:00'); // past
    await book(who.cookies, bela?.id ?? '', '2026-12-05', '09:00'); // another place
    const cancelled = await book(who.cookies, place, '2026-12-06', '09:00');
    expect(
      (
        await request(server)
          .patch(`/appointments/${cancelled}`)
          .set('Cookie', who.cookies)
          .send({ status: 'cancelled', overlapConfirmed: false })
      ).status,
    ).toBe(200);
    const missedLater = await book(who.cookies, place, '2026-12-02', '11:00');
    expect(
      (
        await request(server)
          .patch(`/appointments/${missedLater}`)
          .set('Cookie', who.cookies)
          .send({ status: 'missed', overlapConfirmed: false })
      ).status,
    ).toBe(200);

    clock.set('2026-12-02', '13:59');
    const before = await archive(who.cookies, place, false);
    expect(before.status).toBe(409);
    expect(before.body).toEqual({
      type: 'archive_unconfirmed',
      title: expect.any(String) as unknown,
      status: 409,
      futureAppointments: 1,
    });
    expect(await archivedAt(place)).toBeNull();

    clock.set('2026-12-02', '14:00');
    const atStart = await archive(who.cookies, place, false);
    expect(atStart.body).toMatchObject({ futureAppointments: 0 });

    // Four ahead → 4.
    clock.set('2026-12-02', '13:00');
    await book(who.cookies, place, '2026-12-03', '08:00');
    await book(who.cookies, place, '2026-12-04', '08:00');
    await book(who.cookies, place, '2027-01-04', '08:00');
    expect((await archive(who.cookies, place, false)).body).toMatchObject({
      futureAppointments: 4,
    });
    expect(await archivedAt(place)).toBeNull();
    expect(today).toBeTruthy();

    const confirmed = await archive(who.cookies, place, true);
    expect(confirmed.status).toBe(200);
    const archived = (confirmed.body as { workplace: Place }).workplace;
    expect(archived).toMatchObject({ id: place, name: 'Odonto Centro', position: 2 });
    expect(archived.archivedAt).not.toBeNull();
    const stamp = await archivedAt(place);

    // An archived place answers as it is, either way.
    for (const again of [true, false]) {
      const response = await archive(who.cookies, place, again);
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ workplace: archived });
    }
    expect(await archivedAt(place)).toEqual(stamp);
  });

  it("an archived place's name can be added again with the next position", async () => {
    const who = await signedIn(['Clínica Bela Vista', 'Odonto Centro']);
    const odonto = who.places[1]?.id ?? '';

    const taken = await request(server)
      .post('/workplaces')
      .set('Cookie', who.cookies)
      .send({ name: '  odonto   CENTRO ' });
    expect(taken.status).toBe(409);
    expect(taken.body).toMatchObject({ type: 'workplace_name_taken' });

    expect((await archive(who.cookies, odonto, true)).status).toBe(200);
    const again = await request(server)
      .post('/workplaces')
      .set('Cookie', who.cookies)
      .send({ name: 'Odonto Centro' });
    expect(again.status).toBe(201);
    expect(again.body).toMatchObject({ name: 'Odonto Centro', position: 3, archivedAt: null });

    // Now the new one is the active place with that name.
    const twice = await request(server)
      .post('/workplaces')
      .set('Cookie', who.cookies)
      .send({ name: 'ODONTO CENTRO' });
    expect(twice.status).toBe(409);

    const every = await list(who.cookies, { archived: 'include' });
    expect(
      (every.body as { workplaces: Place[] }).workplaces.map(({ name, position, archivedAt }) => ({
        name,
        position,
        archived: archivedAt !== null,
      })),
    ).toEqual([
      { name: 'Clínica Bela Vista', position: 1, archived: false },
      { name: 'Odonto Centro', position: 2, archived: true },
      { name: 'Odonto Centro', position: 3, archived: false },
    ]);
  });
});
