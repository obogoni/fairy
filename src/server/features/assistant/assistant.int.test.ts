import pg from 'pg';
import { MeterProvider, MetricReader, type MetricData } from '@opentelemetry/sdk-metrics';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type { AssistantTurnResponse } from '../../../shared/assistant.js';
import type { Clock } from '../../common/clock.js';
import { FakeProvider, toolReply } from '../../test-support/fake-assistant-provider.js';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';
import { ClaudeProvider } from './claude.provider.js';

const db = inject('db');

/** Thursday 10 December 2026, 09:00 in São Paulo. */
const THURSDAY = new Date('2026-12-10T12:00:00Z');

/** Reads metrics on demand instead of pushing them anywhere. */
class TestReader extends MetricReader {
  protected onShutdown(): Promise<void> {
    return Promise.resolve();
  }
  protected onForceFlush(): Promise<void> {
    return Promise.resolve();
  }
}

/** pino's own fields and nestjs-pino's request context; every other field was chosen. */
const PINO_OWN = ['level', 'time', 'pid', 'hostname', 'msg', 'reqId', 'context'];

const nothing = toolReply({ type: 'nothing' });

const bodyOf = (response: request.Response) => response.body as AssistantTurnResponse;

describe('assistant turns', () => {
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
    tenantId: string;
    email: string;
    places: string[];
  }

  /** An invited dentist signed in, with the named workplaces in order and the given settings. */
  async function dentist(
    names = ['Odonto Centro', 'Clínica Bela Vista'],
    settings: Record<string, unknown> = { defaultDurationMinutes: 45 },
  ): Promise<Dentist> {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const run = await signIn(server, identity);
    const session = await request(server).get('/session').set('Cookie', run.cookies);
    const places: string[] = [];
    for (const name of names) {
      const added = await request(server)
        .post('/workplaces')
        .set('Cookie', run.cookies)
        .send({ name });
      places.push((added.body as { id: string }).id);
    }
    await request(server).patch('/settings').set('Cookie', run.cookies).send(settings);
    return {
      cookies: run.cookies,
      tenantId: (session.body as { tenantId: string }).tenantId,
      email: identity.email,
      places,
    };
  }

  function turn(who: Dentist | undefined, body: unknown) {
    const post = request(server).post('/assistant/turns');
    return (who === undefined ? post : post.set('Cookie', who.cookies)).send(body as object);
  }

  const say = (text: string, transcript: unknown[] = []) => ({ transcript, message: { text } });

  function proposalAt(place: string | undefined, fields: Record<string, unknown> = {}) {
    return toolReply({
      type: 'proposal',
      patientName: 'Pedro',
      patientPhone: null,
      workplaceId: place,
      localDate: '2026-12-10',
      localStart: '15:00',
      durationMinutes: null,
      dateFrom: 'weekday',
      ...fields,
    });
  }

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

  /** Makes `count` turns answered `nothing`. */
  async function spend(who: Dentist, count: number): Promise<void> {
    fake.answer(nothing);
    for (let index = 0; index < count; index += 1) {
      expect((await turn(who, say('obrigado!'))).status).toBe(200);
    }
  }

  it("POST /assistant/turns answers a proposal in the booking form's fields", async () => {
    clock.at = THURSDAY;
    const who = await dentist();
    fake.answer(proposalAt(who.places[0], { dateFrom: 'next_weekday', localDate: '2026-12-17' }));

    const response = await turn(who, say('marcar Pedro quinta que vem às 15h no Centro'));

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body).toEqual({
      transcript: [{ role: 'dentist', text: 'marcar Pedro quinta que vem às 15h no Centro' }],
      outcome: {
        type: 'proposal',
        proposal: {
          kind: 'book',
          patientName: 'Pedro',
          patientPhone: null,
          workplaceId: who.places[0],
          localDate: '2026-12-17',
          localStart: '15:00',
          durationMinutes: 45,
        },
      },
    });

    // The plan's own example: "quinta" sent on a Wednesday, 9 December.
    clock.at = new Date('2026-12-09T12:00:00Z');
    fake.answer(proposalAt(who.places[0], { dateFrom: 'weekday', localDate: '2026-12-10' }));
    const quinta = await turn(who, say('marcar Pedro quinta às 15h no Centro'));
    expect(quinta.body).toMatchObject({
      outcome: { type: 'proposal', proposal: { localDate: '2026-12-10', durationMinutes: 45 } },
    });
    clock.at = THURSDAY;
  });

  it('POST /assistant/turns answers nothing when the provider finds no request', async () => {
    const who = await dentist();
    fake.answer(nothing);

    const response = await turn(who, say('obrigado!'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      transcript: [{ role: 'dentist', text: 'obrigado!' }],
      outcome: { type: 'nothing' },
    });
  });

  it('POST /assistant/turns drops an archived or made-up workplace and asks for the place', async () => {
    const who = await dentist(['Odonto Centro', 'Clínica Bela Vista', 'Consultório Antigo']);
    const archived = who.places[2] ?? '';
    const archive = await request(server)
      .post(`/workplaces/${archived}/archive`)
      .set('Cookie', who.cookies)
      .send({ confirmed: true });
    expect(archive.status).toBe(200);
    const active = who.places.slice(0, 2);

    for (const id of [archived, uuidv7(), 'Odonto Centro']) {
      fake.answer(proposalAt(id, { dateFrom: 'date' }));
      const response = await turn(who, say('marcar Pedro hoje 15h no Centro'));
      expect(response.status, id).toBe(200);
      expect(bodyOf(response).outcome, id).toEqual({
        type: 'question',
        field: 'workplaceId',
        choices: active,
      });
    }

    fake.answer(
      toolReply({ type: 'question', field: 'workplaceId', choices: [archived, active[1]] }),
    );
    const asked = await turn(who, say('marcar Pedro hoje 15h no Centro'));
    expect(bodyOf(asked).outcome).toEqual({
      type: 'question',
      field: 'workplaceId',
      choices: [active[1]],
    });
  });

  it("POST /assistant/turns refuses a past date by the tenant's own today", async () => {
    const who = await dentist();
    // 9 December, 23:30 in São Paulo; already 10 December in UTC.
    clock.at = new Date('2026-12-10T02:30:00Z');
    try {
      fake.answer(proposalAt(who.places[0], { localDate: '2026-12-09', dateFrom: 'today' }));
      const today = await turn(who, say('marcar Pedro hoje 15h no Centro'));
      expect(bodyOf(today).outcome).toMatchObject({
        type: 'proposal',
        proposal: { localDate: '2026-12-09' },
      });

      fake.answer(proposalAt(who.places[0], { localDate: '2026-12-08', dateFrom: 'date' }));
      const past = await turn(who, say('marcar Pedro dia 8 às 15h no Centro'));
      expect(past.status).toBe(200);
      expect(bodyOf(past).outcome).toEqual({ type: 'question', field: 'localDate', choices: [] });
    } finally {
      clock.at = THURSDAY;
    }
  });

  it('POST /assistant/turns returns the transcript sent with the message and the question appended', async () => {
    const who = await dentist();
    const earlier = [
      { role: 'dentist', text: 'marcar Pedro' },
      {
        role: 'assistant',
        question: { field: 'localDate', choices: ['2026-12-10', '2026-12-17'] },
      },
      { role: 'dentist', choice: '2026-12-17' },
    ];

    fake.answer(toolReply({ type: 'question', field: 'workplaceId', choices: [] }));
    const asked = await turn(who, say('às 15h', earlier));
    expect(asked.status).toBe(200);
    expect(bodyOf(asked).transcript).toEqual([
      ...earlier,
      { role: 'dentist', text: 'às 15h' },
      { role: 'assistant', question: { field: 'workplaceId', choices: who.places } },
    ]);

    fake.answer(proposalAt(who.places[0], { dateFrom: 'date', localDate: '2026-12-17' }));
    const proposed = await turn(who, {
      transcript: bodyOf(asked).transcript,
      message: { choice: who.places[0] },
    });
    expect(bodyOf(proposed).outcome).toMatchObject({ type: 'proposal' });
    expect(bodyOf(proposed).transcript).toEqual([
      ...bodyOf(asked).transcript,
      { role: 'dentist', choice: who.places[0] },
    ]);

    fake.answer(nothing);
    const none = await turn(who, say('obrigado!', [{ role: 'dentist', text: 'oi' }]));
    expect(bodyOf(none).transcript).toEqual([
      { role: 'dentist', text: 'oi' },
      { role: 'dentist', text: 'obrigado!' },
    ]);
  });

  it('POST /assistant/turns answers nothing instead of a question past 12 entries', async () => {
    const who = await dentist();
    const ask = toolReply({ type: 'question', field: 'patientName', choices: [] });
    /** Turns answered one by one, each sending the transcript the last answer carried. */
    let transcript: unknown[] = [];
    const seen: string[] = [];
    for (let step = 0; step < 8; step += 1) {
      fake.answer(ask);
      const response = await turn(who, say(`mensagem ${String(step)}`, transcript));
      expect(response.status, String(step)).toBe(200);
      seen.push(`${String(transcript.length)}:${bodyOf(response).outcome.type}`);
      // After nothing the client starts a new conversation.
      transcript = bodyOf(response).outcome.type === 'nothing' ? [] : bodyOf(response).transcript;
    }
    // Six questions fill 12 entries; the seventh would pass 12 and answers nothing instead.
    expect(seen).toEqual([
      '0:question',
      '2:question',
      '4:question',
      '6:question',
      '8:question',
      '10:question',
      '12:nothing',
      '0:question',
    ]);
  });

  it('POST /assistant/turns accepts a choice only from the last question', async () => {
    const who = await dentist();
    const asked = [
      { role: 'dentist', text: 'marcar Pedro quinta' },
      { role: 'assistant', question: { field: 'durationMinutes', choices: ['30', '60'] } },
    ];
    const calls = fake.requests.length;
    fake.answer(nothing);

    expect((await turn(who, { transcript: asked, message: { choice: '60' } })).status).toBe(200);
    for (const body of [
      { transcript: asked, message: { choice: '45' } },
      { transcript: [], message: { choice: '60' } },
      { transcript: [asked[0]], message: { choice: '60' } },
    ]) {
      const refused = await turn(who, body);
      expect(refused.status).toBe(400);
      expect(refused.body).toMatchObject({ type: 'validation_error' });
    }
    expect(fake.requests.length - calls).toBe(1);
  });

  it('POST /assistant/turns refuses a broken body without calling the provider', async () => {
    const who = await dentist();
    const entry = { role: 'dentist', text: 'oi' };
    const calls = fake.requests.length;
    const start = testApp.logs().length;

    for (const body of [
      { transcript: Array.from({ length: 13 }, () => entry), message: { text: 'oi' } },
      { transcript: [], message: { text: 'b'.repeat(4_001) } },
      { transcript: [], message: { text: '    ' } },
      {
        transcript: [{ role: 'assistant', question: { field: 'patientPhone', choices: [] } }],
        message: { text: 'oi' },
      },
      {
        transcript: [
          {
            role: 'assistant',
            question: {
              field: 'localStart',
              choices: ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'],
            },
          },
        ],
        message: { text: 'oi' },
      },
      { transcript: [], message: { text: 'oi' }, tenantId: who.tenantId },
      { transcript: [] },
      { transcript: [], message: { text: 'oi', choice: '30' } },
    ]) {
      const response = await turn(who, body);
      expect(response.status, JSON.stringify(body).slice(0, 80)).toBe(400);
      expect(response.body).toMatchObject({ type: 'validation_error', status: 400 });
    }
    expect(fake.requests.length).toBe(calls);
    expect(turnLines(start)).toEqual([]);

    fake.answer(nothing);
    const twelve = Array.from({ length: 12 }, () => entry);
    expect((await turn(who, say('b'.repeat(4_000), twelve))).status).toBe(200);
  });

  it('POST /assistant/turns writes nothing to any table', async () => {
    const who = await dentist();
    fake.answer(proposalAt(who.places[0], { dateFrom: 'today' }));
    const before = await everyRow();

    const response = await turn(who, say('marcar Pedro hoje 15h no Centro'));

    expect(bodyOf(response).outcome).toMatchObject({ type: 'proposal' });
    expect(await everyRow()).toEqual(before);
  });

  it('POST /assistant/turns without a session answers 401 and calls no provider', async () => {
    const calls = fake.requests.length;
    fake.answer(nothing);

    for (const cookies of [undefined, ['sid=not-a-session']]) {
      const post = request(server).post('/assistant/turns');
      const response = await (cookies === undefined ? post : post.set('Cookie', cookies)).send(
        say('oi'),
      );
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ type: 'unauthorized' });
    }
    expect(fake.requests.length).toBe(calls);
  });

  it('POST /assistant/turns caps a tenant at 50 turns a day in its own zone', async () => {
    clock.at = THURSDAY;
    try {
      const who = await dentist();
      await spend(who, 49);
      expect((await turn(who, say('obrigado!'))).status).toBe(200);

      const calls = fake.requests.length;
      const capped = await turn(who, say('obrigado!'));
      expect(capped.status).toBe(429);
      expect(capped.body).toMatchObject({ type: 'too_many_requests', status: 429 });
      expect(fake.requests.length).toBe(calls);

      const other = await dentist();
      expect((await turn(other, say('obrigado!'))).status).toBe(200);

      // 23:59 on the 10th in São Paulo is still the same day; 00:00 on the 11th is not.
      clock.at = new Date('2026-12-11T02:59:00Z');
      expect((await turn(who, say('obrigado!'))).status).toBe(429);
      clock.at = new Date('2026-12-11T03:00:00Z');
      expect((await turn(who, say('obrigado!'))).status).toBe(200);
    } finally {
      clock.at = THURSDAY;
    }
  });

  it('POST /assistant/turns counts provider calls toward the cap, never refused requests', async () => {
    const who = await dentist();
    await spend(who, 48);
    // Refused before the provider: none of these count.
    for (let index = 0; index < 5; index += 1) {
      expect((await turn(who, say(''))).status).toBe(400);
      expect((await request(server).post('/assistant/turns').send(say('oi'))).status).toBe(401);
    }
    expect((await turn(who, say('obrigado!'))).status).toBe(200);
    // Turn 50 reaches the provider and fails: it counts.
    fake.answer(new Error('overloaded'));
    expect((await turn(who, say('obrigado!'))).status).toBe(503);
    fake.answer(nothing);
    expect((await turn(who, say('obrigado!'))).status).toBe(429);
    // A 429 does not count either: still capped, not further behind.
    expect((await turn(who, say('obrigado!'))).status).toBe(429);
  });

  it('POST /assistant/turns holds the cap under concurrent turns', async () => {
    const who = await dentist();
    await spend(who, 48);
    const calls = fake.requests.length;

    const statuses = (
      await Promise.all(Array.from({ length: 5 }, () => turn(who, say('obrigado!'))))
    ).map((response) => response.status);

    expect(statuses.filter((status) => status === 200)).toHaveLength(2);
    expect(statuses.filter((status) => status === 429)).toHaveLength(3);
    expect(fake.requests.length - calls).toBe(2);
  });

  it('POST /assistant/turns answers 503 when the provider takes over 30 s', async () => {
    const who = await dentist();
    fake.answer('hang');
    const start = testApp.logs().length;
    const name = 'Paciente Canário Zé';
    const phone = '(11) 98888-7777';
    const text = `Oi, aqui é ${name}, meu telefone é ${phone}, posso ir quinta às 15h?`;

    const began = performance.now();
    const response = await turn(who, say(text));
    const seconds = (performance.now() - began) / 1000;

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ type: 'service_unavailable', status: 503 });
    expect(seconds).toBeGreaterThanOrEqual(30);
    expect(seconds).toBeLessThan(31);
    expect(turnLines(start)).toMatchObject([
      { outcome: 'unavailable', reason: 'timeout', providerCalls: 1 },
    ]);
    const logged = JSON.stringify(testApp.logs().slice(start));
    for (const needle of [name, 'Canário', phone, '98888-7777', '11988887777', 'posso ir quinta']) {
      expect(logged, `log contains ${needle}`).not.toContain(needle);
    }
  }, 45_000);

  it('POST /assistant/turns answers 503 for provider errors, refusals and unparsed outcomes', async () => {
    // The real provider and SDK, with Anthropic's API answered by a script.
    const answers: (() => Response)[] = [];
    const json = (status: number, body: unknown) => () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    const apiError = (status: number, type: string) =>
      json(status, { type: 'error', error: { type, message: 'fake' } });
    const message = (stopReason: string, input: unknown) =>
      json(200, {
        id: 'msg_test',
        type: 'message',
        role: 'assistant',
        model: 'claude-haiku-5-5',
        content: [{ type: 'tool_use', id: 'toolu_1', name: 'outcome', input }],
        stop_reason: stopReason,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 2 },
      });
    let posts = 0;
    const fetchImpl = (() => {
      posts += 1;
      const next = answers.shift();
      return next === undefined
        ? Promise.reject(new TypeError('fetch failed'))
        : Promise.resolve(next());
    }) as unknown as typeof fetch;
    const real = await createTestApp(
      { DATABASE_URL: db.appUrl },
      [],
      new MeterProvider(),
      clock,
      new ClaudeProvider('sk-ant-test-key', fetchImpl),
    );
    try {
      const identity = newIdentity();
      await invite(db.ownerUrl, identity.email);
      const run = await signIn(real.app.getHttpServer(), identity);
      const send = () =>
        request(real.app.getHttpServer())
          .post('/assistant/turns')
          .set('Cookie', run.cookies)
          .send(say('marcar Pedro amanhã às 10h'));

      const cases: [string, (() => Response)[], number, string][] = [
        ['402 spend limit', [apiError(402, 'billing_error')], 1, 'provider_error'],
        ['401 key refused', [apiError(401, 'authentication_error')], 1, 'provider_error'],
        [
          '529 overloaded, retried twice',
          [1, 2, 3].map(() => apiError(529, 'overloaded_error')),
          3,
          'provider_error',
        ],
        ['connection error, retried twice', [], 3, 'provider_error'],
        ['refusal', [message('refusal', { type: 'nothing' })], 1, 'refusal'],
        [
          'unparsed twice',
          [message('tool_use', { type: 'maybe' }), message('tool_use', { type: 'maybe' })],
          2,
          'unparsed',
        ],
      ];
      for (const [name, script, expectedPosts, reason] of cases) {
        answers.splice(0, answers.length, ...script);
        posts = 0;
        const logStart = real.logs().length;
        const response = await send();
        expect(
          real
            .logs()
            .slice(logStart)
            .filter((line) => line.msg === 'assistant.turn'),
          name,
        ).toMatchObject([{ outcome: 'unavailable', reason }]);
        expect(response.status, name).toBe(503);
        expect(response.body, name).toEqual({
          type: 'service_unavailable',
          title: 'Assistant unavailable',
          status: 503,
        });
        expect(posts, name).toBe(expectedPosts);
      }

      answers.splice(
        0,
        answers.length,
        message('tool_use', { type: 'maybe' }),
        message('tool_use', { type: 'nothing' }),
      );
      const recovered = await send();
      expect(recovered.status).toBe(200);
      expect(bodyOf(recovered).outcome).toEqual({ type: 'nothing' });
    } finally {
      await real.close();
    }
  });

  it('POST /assistant/turns sends the provider the turn and the agenda facts only', async () => {
    const who = await dentist(
      ['Odonto Centro', 'Clínica Bela Vista', 'Consultório Arquivado Velho'],
      {
        defaultDurationMinutes: 60,
        timeZone: 'America/Manaus',
      },
    );
    const archived = who.places[2] ?? '';
    await request(server)
      .post(`/workplaces/${archived}/archive`)
      .set('Cookie', who.cookies)
      .send({ confirmed: true });
    const booked = await request(server).post('/appointments').set('Cookie', who.cookies).send({
      submissionId: uuidv7(),
      patientName: 'Maria Teste',
      patientPhone: '(11) 90000-0042',
      workplaceId: who.places[0],
      localDate: '2026-12-11',
      localStart: '10:00',
      durationMinutes: 60,
      overlapConfirmed: false,
    });
    expect(booked.status).toBe(201);
    const calls = fake.requests.length;
    fake.answer(nothing);

    const transcript = [
      { role: 'dentist', text: 'marcar Pedro Lima amanhã' },
      { role: 'assistant', question: { field: 'workplaceId', choices: who.places.slice(0, 2) } },
      { role: 'dentist', choice: who.places[1] },
    ];
    expect((await turn(who, say('às 15h', transcript))).status).toBe(200);

    expect(fake.requests.length - calls).toBe(1);
    const sent = JSON.stringify(fake.requests.at(-1));
    for (const expected of [
      'marcar Pedro Lima amanhã',
      'às 15h',
      who.places[0] ?? 'missing',
      'Odonto Centro',
      who.places[1] ?? 'missing',
      'Clínica Bela Vista',
      // 09:00 UTC-3 is 08:00 in Manaus: still Thursday the 10th.
      '2026-12-10 quinta-feira (hoje)',
      'America/Manaus',
      '2026-12-24',
      '60 minutes',
    ]) {
      expect(sent, `request lacks ${expected}`).toContain(expected);
    }
    for (const absent of [
      who.tenantId,
      who.email,
      ...who.cookies.map((pair) => pair.slice(pair.indexOf('=') + 1)),
      archived,
      'Consultório Arquivado Velho',
      'Maria Teste',
      '90000-0042',
      '2026-12-25',
    ]) {
      expect(sent, `request holds ${absent}`).not.toContain(absent);
    }
  });

  it('POST /assistant/turns keeps no conversation between turns', async () => {
    const who = await dentist();
    fake.answer(toolReply({ type: 'question', field: 'patientName', choices: [] }));
    const asked = await turn(who, say('Oi, posso ir amanhã às 10h na Odonto Centro?'));
    expect(bodyOf(asked).outcome).toEqual({ type: 'question', field: 'patientName', choices: [] });

    fake.answer(nothing);
    const calls = fake.requests.length;
    expect((await turn(who, say('Beatriz Alves'))).status).toBe(200);

    expect(fake.requests.length - calls).toBe(1);
    const second = fake.requests.at(-1);
    expect(second?.messages).toEqual([
      { role: 'user', content: '<message>\nBeatriz Alves\n</message>' },
    ]);
    expect(JSON.stringify(second)).not.toContain('posso ir amanhã');
  });

  it("POST /assistant/turns reads only the signed-in tenant's places and settings", async () => {
    const a = await dentist(['Odonto Centro A', 'Clínica A']);
    const b = await dentist(['Consultório Só Do B'], {
      defaultDurationMinutes: 90,
      timeZone: 'America/Noronha',
    });
    fake.answer(proposalAt(b.places[0], { dateFrom: 'date', localDate: '2026-12-11' }));
    const calls = fake.requests.length;

    const response = await turn(a, say('marcar Pedro amanhã às 10h no B'));

    expect(bodyOf(response).outcome).toEqual({
      type: 'question',
      field: 'workplaceId',
      choices: a.places,
    });
    expect(fake.requests.length - calls).toBe(1);
    const sent = JSON.stringify(fake.requests.at(-1));
    for (const absent of [
      b.places[0] ?? 'missing',
      'Consultório Só Do B',
      'America/Noronha',
      '90 minutes',
    ]) {
      expect(sent, absent).not.toContain(absent);
    }
    expect(sent).toContain('45 minutes');
  });

  it('POST /assistant/turns logs one assistant.turn line of chosen fields per turn', async () => {
    const who = await dentist();
    const paths: [string, () => Promise<number>][] = [
      [
        'proposal',
        async () => {
          fake.answer(proposalAt(who.places[0], { dateFrom: 'today' }));
          return (await turn(who, say('marcar Pedro hoje 15h no Centro'))).status;
        },
      ],
      [
        'question',
        async () => {
          fake.answer(toolReply({ type: 'question', field: 'patientName', choices: [] }));
          return (await turn(who, say('amanhã 10h'))).status;
        },
      ],
      [
        'nothing',
        async () => {
          fake.answer(nothing);
          return (await turn(who, say('obrigado!'))).status;
        },
      ],
      [
        'unavailable',
        async () => {
          fake.answer(new Error('overloaded'));
          return (await turn(who, say('obrigado!'))).status;
        },
      ],
    ];
    for (const [outcome, run] of paths) {
      const start = testApp.logs().length;
      expect(await run(), outcome).toBeLessThan(600);
      const lines = turnLines(start);
      expect(lines, outcome).toHaveLength(1);
      const line = lines[0] ?? {};
      expect(line, outcome).toMatchObject({ outcome, tenantId: who.tenantId, level: 30 });
      expect(
        Object.keys(line)
          .filter((key) => !PINO_OWN.includes(key))
          .sort(),
        outcome,
      ).toEqual(
        [
          'inputTokens',
          'ms',
          'outcome',
          'outputTokens',
          'providerCalls',
          'searches',
          'images',
          'tenantId',
          ...(outcome === 'unavailable' ? ['reason'] : []),
        ].sort(),
      );
      expect(line.searches, outcome).toBe(0);
      expect(line.images, outcome).toBe(0);
      if (outcome === 'unavailable') {
        expect(line.reason).toBe('provider_error');
      }
      expect(typeof line.ms).toBe('number');
      expect(line.providerCalls, outcome).toBe(1);
      expect(line.inputTokens, outcome).toBe(outcome === 'unavailable' ? 0 : 100);
      expect(line.outputTokens, outcome).toBe(outcome === 'unavailable' ? 0 : 20);
    }

    await spend(who, 46);
    const start = testApp.logs().length;
    expect((await turn(who, say('obrigado!'))).status).toBe(429);
    expect(turnLines(start)).toMatchObject([
      { outcome: 'capped', providerCalls: 0, inputTokens: 0, outputTokens: 0 },
    ]);
    expect(turnLines(start)[0]).not.toHaveProperty('reason');
  });

  it('POST /assistant/turns records turns, durations and proposals by outcome and kind', async () => {
    async function points(
      name: string,
    ): Promise<{ attributes: Record<string, unknown>; value: unknown }[]> {
      const { resourceMetrics } = await reader.collect();
      const metric = resourceMetrics.scopeMetrics
        .flatMap((scope) => scope.metrics)
        .find((m: MetricData) => m.descriptor.name === name);
      const found: { attributes: Record<string, unknown>; value: unknown }[] =
        metric?.dataPoints ?? [];
      return found;
    }
    const count = (value: unknown) =>
      typeof value === 'number' ? value : ((value as { count?: number }).count ?? 0);
    /** The turns counter also carries `input` (FRY-44, SHOT-21); the others only `attribute`. */
    async function totals(name: string, attribute: string): Promise<Record<string, number>> {
      const result: Record<string, number> = {};
      for (const point of await points(name)) {
        expect(Object.keys(point.attributes).sort(), name).toEqual(
          name === 'fairy.assistant.turns' ? [attribute, 'input'].sort() : [attribute],
        );
        const key = String(point.attributes[attribute]);
        result[key] = (result[key] ?? 0) + count(point.value);
      }
      return result;
    }
    const delta = (
      after: Record<string, number>,
      before: Record<string, number>,
    ): Record<string, number> =>
      Object.fromEntries(
        Object.entries(after)
          .map(([key, value]): [string, number] => [key, value - (before[key] ?? 0)])
          .filter(([, value]) => value !== 0),
      );

    const before = {
      turns: await totals('fairy.assistant.turns', 'outcome'),
      duration: await totals('fairy.assistant.turn.duration', 'outcome'),
      proposals: await totals('fairy.assistant.proposals', 'kind'),
    };
    const who = await dentist();
    fake.answer(proposalAt(who.places[0], { dateFrom: 'today' }));
    await turn(who, say('marcar Pedro hoje 15h no Centro'));
    await turn(who, say('marcar Ana hoje 16h no Centro'));
    fake.answer(toolReply({ type: 'question', field: 'patientName', choices: [] }));
    await turn(who, say('amanhã 10h'));
    fake.answer(nothing);
    await turn(who, say('obrigado!'));
    fake.answer(new Error('overloaded'));
    await turn(who, say('obrigado!'));
    await spend(who, 45);
    await turn(who, say('obrigado!'));

    const turns = delta(await totals('fairy.assistant.turns', 'outcome'), before.turns);
    expect(turns).toEqual({ proposal: 2, question: 1, nothing: 46, unavailable: 1, capped: 1 });
    expect(
      delta(await totals('fairy.assistant.turn.duration', 'outcome'), before.duration),
    ).toEqual(turns);
    expect(delta(await totals('fairy.assistant.proposals', 'kind'), before.proposals)).toEqual({
      book: 2,
    });

    const recorded = JSON.stringify([
      await points('fairy.assistant.turns'),
      await points('fairy.assistant.turn.duration'),
      await points('fairy.assistant.proposals'),
    ]);
    for (const needle of [who.tenantId, ...who.places, 'Pedro', 'marcar']) {
      expect(recorded, needle).not.toContain(needle);
    }
  });
});
