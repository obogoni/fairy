import type Anthropic from '@anthropic-ai/sdk';
import { MeterProvider, MetricReader } from '@opentelemetry/sdk-metrics';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type { AssistantTurnResponse } from '../../../shared/assistant.js';
import type { Clock } from '../../common/clock.js';
import { FakeProvider, findReply, toolReply } from '../../test-support/fake-assistant-provider.js';
import { invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

/** Thursday 10 December 2026, 09:00 in São Paulo: the search reads 10 Dec to 20 Jan. */
const THURSDAY = new Date('2026-12-10T12:00:00Z');

class TestReader extends MetricReader {
  protected onShutdown(): Promise<void> {
    return Promise.resolve();
  }
  protected onForceFlush(): Promise<void> {
    return Promise.resolve();
  }
}

const nothing = toolReply({ type: 'nothing' });

const bodyOf = (response: request.Response) => response.body as AssistantTurnResponse;

/** The text of every tool result the provider was sent in `params`. */
function toolResults(params: Anthropic.MessageCreateParamsNonStreaming | undefined): string[] {
  return (params?.messages ?? []).flatMap((message) =>
    typeof message.content === 'string'
      ? []
      : message.content.flatMap((block) =>
          block.type === 'tool_result' && typeof block.content === 'string' ? [block.content] : [],
        ),
  );
}

describe('assistant move and cancel turns', () => {
  const clock: Clock & { at: Date } = {
    at: THURSDAY,
    now() {
      return this.at;
    },
  };
  const fake = new FakeProvider(nothing);
  let testApp: TestApp;
  let server: ReturnType<TestApp['app']['getHttpServer']>;

  beforeAll(async () => {
    testApp = await createTestApp(
      { DATABASE_URL: db.appUrl },
      [],
      new MeterProvider({ readers: [new TestReader()] }),
      clock,
      fake,
    );
    server = testApp.app.getHttpServer();
  });

  afterAll(async () => {
    await testApp.close();
  });

  interface Dentist {
    cookies: string[];
    places: string[];
  }

  /** An invited dentist signed in, with two places and 60-minute appointments by default. */
  async function dentist(names = ['Odonto Centro', 'Clínica Bela Vista']): Promise<Dentist> {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const run = await signIn(server, identity);
    const places: string[] = [];
    for (const name of names) {
      const added = await request(server)
        .post('/workplaces')
        .set('Cookie', run.cookies)
        .send({ name });
      places.push((added.body as { id: string }).id);
    }
    await request(server)
      .patch('/settings')
      .set('Cookie', run.cookies)
      .send({ defaultDurationMinutes: 60 });
    return { cookies: run.cookies, places };
  }

  /** Books an appointment for `who` and returns its id. */
  async function book(
    who: Dentist,
    patientName: string,
    localDate: string,
    localStart = '11:30',
    fields: Record<string, unknown> = {},
  ): Promise<string> {
    const saved = await request(server)
      .post('/appointments')
      .set('Cookie', who.cookies)
      .send({
        submissionId: uuidv7(),
        patientName,
        patientPhone: '11900000002',
        workplaceId: who.places[0],
        localDate,
        localStart,
        durationMinutes: 60,
        overlapConfirmed: true,
        ...fields,
      });
    expect(saved.status).toBe(201);
    return (saved.body as { appointment: { id: string } }).appointment.id;
  }

  function turn(who: Dentist, text: string) {
    return request(server)
      .post('/assistant/turns')
      .set('Cookie', who.cookies)
      .send({ transcript: [], message: { text } });
  }

  function move(appointmentId: string, fields: Record<string, unknown> = {}) {
    return toolReply({
      type: 'proposal',
      kind: 'move',
      appointmentId,
      patientName: null,
      patientPhone: null,
      workplaceId: null,
      localDate: '2026-12-11',
      localStart: '11:30',
      durationMinutes: null,
      dateFrom: 'weekday',
      ...fields,
    });
  }

  it('MC-01 searches by name from today to 41 days ahead, narrowed by the day the conversation gives', async () => {
    clock.at = new Date('2026-12-08T12:00:00Z');
    const who = await dentist();
    const before = await book(who, 'Juliana Rocha', '2026-12-09');
    clock.at = THURSDAY;
    const today = await book(who, 'Juliana Rocha', '2026-12-10');
    const friday = await book(who, 'Juliana Moraes', '2026-12-11', '16:00');
    const lastDay = await book(who, 'Juliana Prado', '2027-01-20');
    const pastRange = await book(who, 'Juliana Lima', '2027-01-21');
    const other = await book(who, 'Ana Souza', '2026-12-11');

    fake.answer(findReply({ name: 'Juliana' }), nothing);
    const calls = fake.requests.length;
    expect((await turn(who, 'remarcar a Juliana')).status).toBe(200);
    const all = toolResults(fake.requests.at(-1)).join('\n');
    expect(fake.requests.length - calls).toBe(2);
    for (const found of [today, friday, lastDay]) {
      expect(all).toContain(found);
    }
    for (const absent of [before, pastRange, other]) {
      expect(all).not.toContain(absent);
    }

    fake.answer(findReply({ name: 'Juliana', day: '2026-12-11' }), nothing);
    await turn(who, 'remarcar a Juliana de sexta');
    const narrowed = toolResults(fake.requests.at(-1)).join('\n');
    expect(narrowed).toContain(friday);
    expect(narrowed).not.toContain(today);
    expect(narrowed).not.toContain(lastDay);

    fake.answer(findReply({ name: 'Juliana', start: '16:00' }), nothing);
    await turn(who, 'remarcar a Juliana das 16h');
    const byStart = toolResults(fake.requests.at(-1)).join('\n');
    expect(byStart).toContain(friday);
    expect(byStart).not.toContain(today);
  });

  it("MC-03 never finds or proposes another tenant's appointment", async () => {
    const a = await dentist(['Odonto Centro A']);
    const b = await dentist(['Consultório B']);
    const mine = await book(a, 'Teresa Lima', '2026-12-11');
    const theirs = await book(b, 'Teresa Lima', '2026-12-11');

    fake.answer(findReply({ name: 'Teresa' }), nothing);
    await turn(a, 'desmarcar a Teresa');
    const found = toolResults(fake.requests.at(-1)).join('\n');
    expect(found).toContain(mine);
    expect(found).not.toContain(theirs);
    expect(found).not.toContain('Consultório B');

    fake.answer(move(theirs));
    const response = await turn(a, 'remarcar a Teresa para sexta às 11h30');
    expect(bodyOf(response).outcome).toEqual({
      type: 'question',
      field: 'appointmentId',
      choices: [],
    });
  });

  it("MC-06 proposes a move with the new date and start and the appointment's own fields", async () => {
    const who = await dentist();
    const juliana = await book(who, 'Juliana Rocha', '2026-12-10', '11:30', {
      workplaceId: who.places[1],
      durationMinutes: 90,
    });

    fake.answer(findReply({ name: 'Juliana' }), move(juliana, { localStart: '14:00' }));
    const response = await turn(who, 'remarcar a Juliana para sexta às 14h');

    expect(response.status).toBe(200);
    expect(bodyOf(response).outcome).toEqual({
      type: 'proposal',
      proposal: {
        kind: 'move',
        appointmentId: juliana,
        fromDate: '2026-12-10',
        patientName: 'Juliana Rocha',
        patientPhone: '11900000002',
        workplaceId: who.places[1],
        localDate: '2026-12-11',
        localStart: '14:00',
        durationMinutes: 90,
      },
    });

    fake.answer(
      findReply({ name: 'Juliana' }),
      move(juliana, {
        workplaceId: who.places[0],
        durationMinutes: 45,
        keepStart: true,
        localStart: null,
      }),
    );
    const changed = await turn(who, 'Juliana para sexta, mesmo horário, no Centro, 45 minutos');
    expect(bodyOf(changed).outcome).toMatchObject({
      type: 'proposal',
      proposal: {
        kind: 'move',
        workplaceId: who.places[0],
        localDate: '2026-12-11',
        localStart: '11:30',
        durationMinutes: 45,
      },
    });
  });

  it('MC-02 finds and proposes only scheduled appointments, never cancelled or missed ones', async () => {
    const who = await dentist();
    const scheduled = await book(who, 'Juliana Rocha', '2026-12-11');
    const cancelled = await book(who, 'Juliana Moraes', '2026-12-11', '14:00');
    const missed = await book(who, 'Juliana Prado', '2026-12-10', '08:00');
    const status = (id: string, to: string) =>
      request(server)
        .patch(`/appointments/${id}`)
        .set('Cookie', who.cookies)
        .send({ status: to, overlapConfirmed: false });
    expect((await status(cancelled, 'cancelled')).status).toBe(200);
    expect((await status(missed, 'missed')).status).toBe(200);

    fake.answer(findReply({ name: 'Juliana' }), nothing);
    await turn(who, 'remarcar a Juliana');
    const found = toolResults(fake.requests.at(-1)).join('\n');
    expect(found).toContain(scheduled);
    expect(found).not.toContain(cancelled);
    expect(found).not.toContain(missed);

    for (const gone of [cancelled, missed]) {
      fake.answer(move(gone));
      const response = await turn(who, 'remarcar a Juliana para sexta às 11h30');
      expect(bodyOf(response).outcome).toEqual({
        type: 'question',
        field: 'appointmentId',
        choices: [],
      });
    }
  });

  it('MC-05 sends the provider only id, name, date, start and place of the 6 soonest matches', async () => {
    const who = await dentist();
    const ids: string[] = [];
    for (let day = 11; day <= 18; day += 1) {
      ids.push(
        await book(who, `Ana Teste ${String(day)}`, `2026-12-${String(day)}`, '09:15', {
          patientPhone: '11987650099',
          durationMinutes: 120,
        }),
      );
    }

    fake.answer(findReply({ name: 'Ana' }), nothing);
    const calls = fake.requests.length;
    await turn(who, 'desmarcar a Ana');

    const lines = toolResults(fake.requests.at(-1)).join('\n').split('\n');
    expect(lines).toHaveLength(7);
    lines.slice(0, 6).forEach((line, index) => {
      const day = String(11 + index);
      expect(line.split(' | ')).toEqual([
        ids[index],
        `Ana Teste ${day}`,
        expect.stringMatching(new RegExp(`^2026-12-${day} \\S+$`)) as string,
        '09:15',
        'Odonto Centro',
      ]);
    });
    expect(lines[6]).toBe('and 2 more');
    const sent = JSON.stringify(fake.requests.slice(calls));
    for (const absent of ['11987650099', '(11) 98765-0099', ids[6] ?? '', ids[7] ?? '']) {
      expect(sent, absent).not.toContain(absent);
    }
  });

  it("MC-09 asks the day of a move to today's weekday named alone, and refuses a past date", async () => {
    const who = await dentist();
    const juliana = await book(who, 'Juliana Rocha', '2026-12-11');

    fake.answer(findReply({ name: 'Juliana' }), move(juliana, { localDate: '2026-12-10' }));
    const thursday = await turn(who, 'remarcar a Juliana para quinta às 11h30');
    expect(bodyOf(thursday).outcome).toEqual({
      type: 'question',
      field: 'localDate',
      choices: ['2026-12-10', '2026-12-17'],
    });

    fake.answer(
      findReply({ name: 'Juliana' }),
      move(juliana, { localDate: '2026-12-08', dateFrom: 'date' }),
    );
    const past = await turn(who, 'remarcar a Juliana para 08/12 às 11h30');
    expect(bodyOf(past).outcome).toEqual({ type: 'question', field: 'localDate', choices: [] });
  });

  it('MC-15 asks which appointment when the proposed id is out of range or not an appointment', async () => {
    const who = await dentist();
    const late = await book(who, 'Juliana Rocha', '2027-01-21');
    for (const id of [late, uuidv7(), 'não-é-um-id']) {
      fake.answer(move(id));
      const response = await turn(who, 'remarcar a Juliana para sexta às 11h30');
      expect(response.status).toBe(200);
      expect(bodyOf(response).outcome).toEqual({
        type: 'question',
        field: 'appointmentId',
        choices: [],
      });
    }
  });
});
