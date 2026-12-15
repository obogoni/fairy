import type Anthropic from '@anthropic-ai/sdk';
import pg from 'pg';
import { MeterProvider, MetricReader, type SumMetricData } from '@opentelemetry/sdk-metrics';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type { AssistantTurnResponse } from '../../../shared/assistant.js';
import type { Clock } from '../../common/clock.js';
import { FakeProvider, findReply, toolReply } from '../../test-support/fake-assistant-provider.js';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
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
  const reader = new TestReader();
  let testApp: TestApp;
  let server: ReturnType<TestApp['app']['getHttpServer']>;

  beforeAll(async () => {
    testApp = await createTestApp(
      { DATABASE_URL: db.appUrl },
      [],
      new MeterProvider({ readers: [reader] }),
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

  /** The dentist taps `chosen` on the question that offered `offered` after `text`. */
  function choose(who: Dentist, text: string, offered: string[], chosen: string) {
    return request(server)
      .post('/assistant/turns')
      .set('Cookie', who.cookies)
      .send({
        transcript: [
          { role: 'dentist', text },
          { role: 'assistant', question: { field: 'appointmentId', choices: offered } },
        ],
        message: { choice: chosen },
      });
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

  it('MC-11 offers the matches as cards, soonest first, at most 6', async () => {
    const who = await dentist();
    const moraes = await book(who, 'Juliana Moraes', '2026-12-10', '16:00', {
      workplaceId: who.places[1],
    });
    const rocha = await book(who, 'Juliana Rocha', '2026-12-10', '11:30');
    const later: string[] = [];
    for (let day = 14; day <= 18; day += 1) {
      later.push(await book(who, `Juliana Teste ${String(day)}`, `2026-12-${String(day)}`));
    }

    fake.answer(
      findReply({ name: 'Juliana', day: '2026-12-10' }),
      toolReply({ type: 'question', field: 'appointmentId', choices: [] }),
    );
    const two = await turn(who, 'remarcar a Juliana de quinta');
    expect(bodyOf(two).outcome).toEqual({
      type: 'question',
      field: 'appointmentId',
      choices: [rocha, moraes],
      appointments: [
        {
          id: rocha,
          patientName: 'Juliana Rocha',
          localDate: '2026-12-10',
          localStart: '11:30',
          workplaceId: who.places[0],
        },
        {
          id: moraes,
          patientName: 'Juliana Moraes',
          localDate: '2026-12-10',
          localStart: '16:00',
          workplaceId: who.places[1],
        },
      ],
    });
    expect(bodyOf(two).transcript.at(-1)).toEqual({
      role: 'assistant',
      question: { field: 'appointmentId', choices: [rocha, moraes] },
    });

    // The model's own choices are never offered: Fairy offers what it read.
    fake.answer(
      findReply({ name: 'Juliana' }),
      toolReply({ type: 'question', field: 'appointmentId', choices: ['made-up'] }),
    );
    const seven = await turn(who, 'remarcar a Juliana');
    expect(bodyOf(seven).outcome).toMatchObject({
      type: 'question',
      field: 'appointmentId',
      choices: [rocha, moraes, ...later.slice(0, 4)],
    });
  });

  it('MC-12 asks which appointment with no choices when none matches', async () => {
    const who = await dentist();
    await book(who, 'Juliana Rocha', '2026-12-11');
    fake.answer(
      findReply({ name: 'Teresa' }),
      toolReply({ type: 'question', field: 'appointmentId', choices: [] }),
    );
    const response = await turn(who, 'Oi, aqui é a Teresa. Vou precisar desmarcar a de amanhã');
    expect(bodyOf(response).outcome).toEqual({
      type: 'question',
      field: 'appointmentId',
      choices: [],
    });
  });

  it('MC-13 asks the patient name and searches nothing when none is named', async () => {
    const who = await dentist();
    await book(who, 'Juliana Rocha', '2026-12-11');
    const start = testApp.logs().length;
    fake.answer(toolReply({ type: 'question', field: 'patientName', choices: [] }));
    const calls = fake.requests.length;

    const response = await turn(who, 'Oi, preciso desmarcar a consulta de amanhã');

    expect(bodyOf(response).outcome).toEqual({
      type: 'question',
      field: 'patientName',
      choices: [],
    });
    expect(fake.requests.length - calls).toBe(1);
    expect(toolResults(fake.requests.at(-1))).toEqual([]);
    const line = testApp
      .logs()
      .slice(start)
      .find((each) => each.msg === 'assistant.turn');
    expect(line?.providerCalls).toBe(1);
  });

  it('MC-14 a tapped appointment is the one moved, with no new search', async () => {
    const who = await dentist();
    const rocha = await book(who, 'Juliana Rocha', '2026-12-10', '11:30');
    const moraes = await book(who, 'Juliana Moraes', '2026-12-10', '16:00');
    fake.answer(move(rocha, { localStart: null, keepStart: true }));
    const calls = fake.requests.length;

    const response = await choose(
      who,
      'Remarcar a Juliana de quinta para sexta, mesmo horário',
      [rocha, moraes],
      rocha,
    );

    expect(fake.requests.length - calls).toBe(1);
    expect(bodyOf(response).outcome).toEqual({
      type: 'proposal',
      proposal: {
        kind: 'move',
        appointmentId: rocha,
        fromDate: '2026-12-10',
        patientName: 'Juliana Rocha',
        patientPhone: '11900000002',
        workplaceId: who.places[0],
        localDate: '2026-12-11',
        localStart: '11:30',
        durationMinutes: 60,
      },
    });
  });

  it('MC-41 proposes only the single match or the tapped one, and asks otherwise', async () => {
    const who = await dentist();
    const rocha = await book(who, 'Juliana Rocha', '2026-12-10', '11:30');
    const moraes = await book(who, 'Juliana Moraes', '2026-12-11', '16:00');

    // Two found: the model picking one itself is answered with the cards.
    fake.answer(findReply({ name: 'Juliana' }), move(moraes));
    const guessed = await turn(who, 'remarcar a Juliana para sexta às 11h30');
    expect(bodyOf(guessed).outcome).toMatchObject({
      type: 'question',
      field: 'appointmentId',
      choices: [rocha, moraes],
    });

    // Narrowed to one by the day the request gives: that one is proposed.
    fake.answer(findReply({ name: 'Juliana', day: '2026-12-11' }), move(moraes));
    const narrowed = await turn(who, 'remarcar a Juliana de sexta para sexta às 11h30');
    expect(bodyOf(narrowed).outcome).toMatchObject({
      type: 'proposal',
      proposal: { kind: 'move', appointmentId: moraes },
    });

    // No search and no tap: the model's id is a guess.
    fake.answer(move(rocha));
    const unsearched = await turn(who, 'remarcar a Juliana para sexta às 11h30');
    expect(bodyOf(unsearched).outcome).toEqual({
      type: 'question',
      field: 'appointmentId',
      choices: [],
    });

    // The tap names Rocha; the model proposing Moraes is a guess.
    fake.answer(move(moraes));
    const other = await choose(who, 'remarcar a Juliana', [rocha, moraes], rocha);
    expect(bodyOf(other).outcome).toEqual({
      type: 'question',
      field: 'appointmentId',
      choices: [],
    });
  });

  it('MC-15 a tapped appointment no longer scheduled or out of range is asked again', async () => {
    const who = await dentist();
    const late = await book(who, 'Juliana Rocha', '2027-01-21');
    const cancelled = await book(who, 'Juliana Moraes', '2026-12-11');
    await request(server)
      .patch(`/appointments/${cancelled}`)
      .set('Cookie', who.cookies)
      .send({ status: 'cancelled', overlapConfirmed: false });
    for (const id of [late, cancelled]) {
      fake.answer(move(id));
      const response = await choose(who, 'remarcar a Juliana', [late, cancelled], id);
      expect(bodyOf(response).outcome).toEqual({
        type: 'question',
        field: 'appointmentId',
        choices: [],
      });
    }
  });

  it('MC-10 proposes a cancel of the one match with its own date, whatever date the model echoes', async () => {
    const who = await dentist();
    const teresa = await book(who, 'Teresa Lima', '2026-12-11', '09:00');
    fake.answer(
      findReply({ name: 'Teresa', day: '2026-12-11' }),
      toolReply({
        type: 'proposal',
        kind: 'cancel',
        appointmentId: teresa,
        localDate: '2026-12-25',
        patientName: null,
        patientPhone: null,
        workplaceId: null,
        localStart: null,
        durationMinutes: null,
      }),
    );
    const calls = fake.requests.length;

    const response = await turn(who, 'Oi, aqui é a Teresa. Vou precisar desmarcar a de amanhã');

    expect(response.status).toBe(200);
    expect(fake.requests.length - calls).toBe(2);
    expect(bodyOf(response).outcome).toEqual({
      type: 'proposal',
      proposal: { kind: 'cancel', appointmentId: teresa, localDate: '2026-12-11' },
    });
  });

  /** Every row of every table, for before/after comparisons. */
  async function everyRow(): Promise<Record<string, unknown[]>> {
    return asOwner(db.ownerUrl, async (client: pg.Client) => {
      const tables = await client.query<{ name: string }>(
        `select table_name as name from information_schema.tables
         where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`,
      );
      const rows: Record<string, unknown[]> = {};
      for (const { name } of tables.rows) {
        rows[name] = (
          await client.query(`select * from ${client.escapeIdentifier(name)} order by 1`)
        ).rows;
      }
      return rows;
    });
  }

  function turnLines(start: number) {
    return testApp
      .logs()
      .slice(start)
      .filter((line) => line.msg === 'assistant.turn');
  }

  const refusal = {
    stop_reason: 'refusal' as const,
    content: [],
    usage: { input_tokens: 10, output_tokens: 0 },
  };

  it('MC-17 a refused or capped move turn answers 503 or 429 as a booking turn does', async () => {
    const who = await dentist();
    await book(who, 'Juliana Rocha', '2026-12-11');

    fake.answer(findReply({ name: 'Juliana' }), refusal);
    const start = testApp.logs().length;
    const refused = await turn(who, 'remarcar a Juliana para sexta às 15h');
    expect(refused.status).toBe(503);
    expect(refused.body).toMatchObject({ type: 'service_unavailable', status: 503 });
    expect(turnLines(start)).toMatchObject([
      { outcome: 'unavailable', reason: 'refusal', providerCalls: 2, searches: 1 },
    ]);

    fake.answer(nothing);
    for (let index = 1; index < 50; index += 1) {
      expect((await turn(who, 'obrigado!')).status).toBe(200);
    }
    const calls = fake.requests.length;
    fake.answer(findReply({ name: 'Juliana' }), nothing);
    const capped = await turn(who, 'desmarcar a Juliana');
    expect(capped.status).toBe(429);
    expect(capped.body).toMatchObject({ type: 'too_many_requests', status: 429 });
    expect(fake.requests.length).toBe(calls);
  });

  it('MC-17 a move turn past its 30 s budget answers 503, its search included', async () => {
    const who = await dentist();
    await book(who, 'Juliana Rocha', '2026-12-11');
    fake.answer(findReply({ name: 'Juliana' }), 'hang');
    const start = testApp.logs().length;

    const began = performance.now();
    const response = await turn(who, 'remarcar a Juliana para sexta às 15h');
    const seconds = (performance.now() - began) / 1000;

    expect(response.status).toBe(503);
    expect(seconds).toBeGreaterThanOrEqual(30);
    expect(seconds).toBeLessThan(31);
    expect(turnLines(start)).toMatchObject([
      { outcome: 'unavailable', reason: 'timeout', providerCalls: 2, searches: 1 },
    ]);
  }, 45_000);

  it('MC-18 move, cancel and choice turns write nothing to any table', async () => {
    const who = await dentist();
    const rocha = await book(who, 'Juliana Rocha', '2026-12-10');
    const moraes = await book(who, 'Juliana Moraes', '2026-12-11');
    const before = await everyRow();

    fake.answer(findReply({ name: 'Juliana Rocha' }), move(rocha));
    expect((await turn(who, 'remarcar a Juliana Rocha para sexta às 11h30')).status).toBe(200);
    fake.answer(
      findReply({ name: 'Juliana Moraes' }),
      toolReply({ type: 'proposal', kind: 'cancel', appointmentId: moraes }),
    );
    expect((await turn(who, 'desmarcar a Juliana Moraes')).status).toBe(200);
    fake.answer(
      findReply({ name: 'Juliana' }),
      toolReply({ type: 'question', field: 'appointmentId', choices: [] }),
    );
    expect((await turn(who, 'remarcar a Juliana')).status).toBe(200);
    fake.answer(move(moraes));
    expect((await choose(who, 'remarcar a Juliana', [rocha, moraes], moraes)).status).toBe(200);

    expect(await everyRow()).toEqual(before);
  });

  it('MC-19 the assistant.turn line counts searches and holds no name, text or appointment id', async () => {
    const who = await dentist();
    const rocha = await book(who, 'Juliana Canário Rocha', '2026-12-10');
    const text = 'Remarcar a Juliana Canário de quinta para sexta, mesmo horário';
    fake.answer(
      findReply({ name: 'Juliana Canário' }),
      findReply({ name: 'Juliana Canário', day: '2026-12-10' }),
      move(rocha, { keepStart: true, localStart: null }),
    );
    const start = testApp.logs().length;

    expect((await turn(who, text)).status).toBe(200);

    const lines = turnLines(start);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ outcome: 'proposal', providerCalls: 3, searches: 2 });
    const logged = JSON.stringify(testApp.logs().slice(start));
    for (const needle of ['Juliana', 'Canário', rocha, 'mesmo horário', '11900000002']) {
      expect(logged, needle).not.toContain(needle);
    }
    const { resourceMetrics } = await reader.collect();
    const attributes = resourceMetrics.scopeMetrics
      .flatMap((scope) => scope.metrics)
      .filter((metric) => metric.descriptor.name.startsWith('fairy.assistant.'))
      .flatMap((metric) => metric.dataPoints.map((point) => JSON.stringify(point.attributes)));
    for (const needle of ['Juliana', rocha]) {
      expect(attributes.join(' '), needle).not.toContain(needle);
    }
  });

  it('MC-20 counts move and cancel proposals by kind', async () => {
    async function kinds(): Promise<Record<string, number>> {
      const { resourceMetrics } = await reader.collect();
      const metric = resourceMetrics.scopeMetrics
        .flatMap((scope) => scope.metrics)
        .find((m) => m.descriptor.name === 'fairy.assistant.proposals') as
        SumMetricData | undefined;
      return Object.fromEntries(
        (metric?.dataPoints ?? []).map((point) => [String(point.attributes.kind), point.value]),
      );
    }
    const who = await dentist();
    const rocha = await book(who, 'Juliana Rocha', '2026-12-10');
    const before = await kinds();

    fake.answer(findReply({ name: 'Juliana' }), move(rocha));
    await turn(who, 'remarcar a Juliana para sexta às 11h30');
    fake.answer(
      findReply({ name: 'Juliana' }),
      toolReply({ type: 'proposal', kind: 'cancel', appointmentId: rocha }),
    );
    await turn(who, 'desmarcar a Juliana');
    fake.answer(
      findReply({ name: 'Juliana' }),
      toolReply({ type: 'proposal', kind: 'cancel', appointmentId: rocha }),
    );
    await turn(who, 'desmarcar a Juliana');

    const after = await kinds();
    expect((after.move ?? 0) - (before.move ?? 0)).toBe(1);
    expect((after.cancel ?? 0) - (before.cancel ?? 0)).toBe(2);
    expect((after.book ?? 0) - (before.book ?? 0)).toBe(0);
  });

  it('MC-06 a move keeps its own place unless the conversation names another', async () => {
    const who = await dentist();
    const juliana = await book(who, 'Juliana Rocha', '2026-12-10', '11:30');

    fake.answer(
      findReply({ name: 'Juliana' }),
      move(juliana, { keepStart: true, localStart: null, workplaceId: who.places[1] }),
    );
    const unnamed = await turn(who, 'Remarcar a Juliana de quinta para sexta, mesmo horário');
    expect(bodyOf(unnamed).outcome).toMatchObject({
      type: 'proposal',
      proposal: { kind: 'move', workplaceId: who.places[0], localStart: '11:30' },
    });

    fake.answer(
      findReply({ name: 'Juliana' }),
      move(juliana, { keepStart: true, localStart: null, workplaceId: who.places[1] }),
    );
    const named = await turn(
      who,
      'Remarcar a Juliana para sexta, mesmo horário, na Clínica Bela Vista',
    );
    expect(bodyOf(named).outcome).toMatchObject({
      type: 'proposal',
      proposal: { kind: 'move', workplaceId: who.places[1] },
    });
  });
});
