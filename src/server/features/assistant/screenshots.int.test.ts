import type Anthropic from '@anthropic-ai/sdk';
import { MeterProvider, MetricReader } from '@opentelemetry/sdk-metrics';
import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type { AssistantTurnResponse } from '../../../shared/assistant.js';
import type { Clock } from '../../common/clock.js';
import { FakeProvider, toolReply } from '../../test-support/fake-assistant-provider.js';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

/** Wednesday 9 December 2026, 09:00 in São Paulo. */
const WEDNESDAY = new Date('2026-12-09T12:00:00Z');

/** A JPEG's base64 of about `bytes` bytes: its first bytes FF D8 FF E0, then filler. */
function jpeg(bytes = 6): string {
  return `/9j/4AAQ${'AAAA'.repeat(Math.max(0, Math.ceil(bytes / 3) - 2))}`;
}

const screenshot = (bytes?: number) => ({ mediaType: 'image/jpeg', data: jpeg(bytes) });

/** Reads metrics on demand instead of pushing them anywhere. */
class TestReader extends MetricReader {
  protected onShutdown(): Promise<void> {
    return Promise.resolve();
  }
  protected onForceFlush(): Promise<void> {
    return Promise.resolve();
  }
}

/** Every row of every table, for before/after comparisons. */
function everyRow(): Promise<Record<string, unknown[]>> {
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

describe('assistant turns with a screenshot', () => {
  const clock: Clock = { now: () => WEDNESDAY };
  const fake = new FakeProvider(toolReply({ type: 'nothing' }));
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

  /** An invited dentist signed in, with one workplace. */
  async function dentist(): Promise<{ cookies: string[]; place: string }> {
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const run = await signIn(server, identity);
    const added = await request(server)
      .post('/workplaces')
      .set('Cookie', run.cookies)
      .send({ name: 'Odonto Centro' });
    return { cookies: run.cookies, place: (added.body as { id: string }).id };
  }

  const turn = (cookies: string[], body: unknown) =>
    request(server)
      .post('/assistant/turns')
      .set('Cookie', cookies)
      .send(body as object);

  /** Juliana Rocha on Thursday at 15:00, as the model would read the chat. */
  const juliana = (place: string) =>
    toolReply({
      type: 'proposal',
      patientName: 'Juliana Rocha',
      patientPhone: null,
      workplaceId: place,
      localDate: '2026-12-10',
      localStart: '15:00',
      durationMinutes: null,
      dateFrom: 'weekday',
    });

  it('SHOT-01 answers a screenshot turn with the outcome a pasted message gets', async () => {
    const who = await dentist();
    fake.answer(juliana(who.place));
    const pasted = await turn(who.cookies, {
      transcript: [],
      message: { text: 'Consegue quinta às 15h? É a revisão do aparelho' },
    });
    fake.answer(juliana(who.place));
    const shot = screenshot();
    const printed = await turn(who.cookies, { transcript: [], message: { image: shot } });

    expect(pasted.status).toBe(200);
    expect(printed.status).toBe(200);
    const outcome = (pasted.body as AssistantTurnResponse).outcome;
    expect(outcome).toEqual({
      type: 'proposal',
      proposal: {
        kind: 'book',
        patientName: 'Juliana Rocha',
        patientPhone: null,
        workplaceId: who.place,
        localDate: '2026-12-10',
        localStart: '15:00',
        durationMinutes: 60,
      },
    });
    expect((printed.body as AssistantTurnResponse).outcome).toEqual(outcome);
    // The transcript keeps the screenshot, so the next turn sends it again.
    expect((printed.body as AssistantTurnResponse).transcript).toEqual([
      { role: 'dentist', image: shot },
    ]);
  });

  it('SHOT-18 sends the screenshot to the provider as an inline image before the note, on each turn', async () => {
    const who = await dentist();
    const shot = screenshot();
    fake.answer(toolReply({ type: 'question', field: 'patientName', choices: [] }));
    const first = await turn(who.cookies, {
      transcript: [],
      message: { image: shot, text: 'é para a filha dela' },
    });
    expect(first.status).toBe(200);
    const sent = fake.requests.at(-1);
    expect(sent?.messages).toEqual([
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: shot.data } },
          { type: 'text', text: '<message>\né para a filha dela\n</message>' },
        ],
      },
    ]);

    fake.answer(toolReply({ type: 'nothing' }));
    const second = await turn(who.cookies, {
      transcript: (first.body as AssistantTurnResponse).transcript,
      message: { text: 'Ana Rocha' },
    });
    expect(second.status).toBe(200);
    const again = fake.requests.at(-1)?.messages[0]?.content as Anthropic.ContentBlockParam[];
    expect(again[0]).toEqual({
      type: 'image',
      source: { type: 'base64', media_type: 'image/jpeg', data: shot.data },
    });
  });

  it('SHOT-17 refuses a screenshot that is not a JPEG, not base64, or 2 MB or more', async () => {
    const who = await dentist();
    const calls = fake.requests.length;
    const refused = [
      { mediaType: 'image/png', data: jpeg() },
      { mediaType: 'image/jpeg', data: 'iVBORw0KGgo=' },
      { mediaType: 'image/jpeg', data: '/9j/4AAQ!!!!' },
      { mediaType: 'image/jpeg', data: jpeg(2_000_000) },
    ];
    for (const image of refused) {
      const response = await turn(who.cookies, { transcript: [], message: { image } });
      expect(response.status, image.mediaType).toBe(400);
      expect((response.body as { type: string }).type).toBe('validation_error');
      // The refusal names where, never the image's bytes.
      expect(response.text).not.toContain(image.data.slice(0, 12));
    }
    expect(fake.requests.length).toBe(calls);
  });

  it('SHOT-16 takes a 6 MB body on /assistant/turns only, and refuses a third screenshot', async () => {
    const who = await dentist();
    fake.answer(toolReply({ type: 'nothing' }));
    const asked = { role: 'assistant', question: { field: 'patientName', choices: [] } };
    // Two screenshots of 1.9 MB: about 5.1 MB of JSON.
    const big = await turn(who.cookies, {
      transcript: [{ role: 'dentist', image: screenshot(1_900_000) }, asked],
      message: { image: screenshot(1_900_000) },
    });
    expect(big.status).toBe(200);

    const third = await turn(who.cookies, {
      transcript: [
        { role: 'dentist', image: screenshot() },
        asked,
        { role: 'dentist', image: screenshot() },
        asked,
      ],
      message: { image: screenshot() },
    });
    expect(third.status).toBe(400);
    expect((third.body as { type: string }).type).toBe('validation_error');

    const overRoute = await request(server)
      .post('/assistant/turns')
      .set('Cookie', who.cookies)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ transcript: [], message: { text: 'x'.repeat(6_400_000) } }));
    expect(overRoute.status).toBe(413);

    // Every other route keeps 100 kB.
    const elsewhere = await request(server)
      .post('/appointments')
      .set('Cookie', who.cookies)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ patientName: 'x'.repeat(3_000_000) }));
    expect(elsewhere.status).toBe(413);
    expect(elsewhere.body).toEqual({ type: 'bad_request', title: 'Bad request', status: 413 });
  });

  it('SHOT-20 a turn with a screenshot writes nothing', async () => {
    const who = await dentist();
    const before = await everyRow();
    fake.answer(juliana(who.place));
    const proposed = await turn(who.cookies, {
      transcript: [],
      message: { image: screenshot(), text: 'é para a filha dela' },
    });
    expect((proposed.body as AssistantTurnResponse).outcome.type).toBe('proposal');
    fake.answer(toolReply({ type: 'question', field: 'patientName', choices: [] }));
    expect(
      (await turn(who.cookies, { transcript: [], message: { image: screenshot() } })).status,
    ).toBe(200);
    expect(await everyRow()).toEqual(before);
  });

  it('SHOT-21 the turn line counts screenshots and the turns counter says image; neither holds image data or its text', async () => {
    const who = await dentist();
    const marker = 'TRANSCRITO-SHOT21';
    const shot = { mediaType: 'image/jpeg', data: `/9j/4AAQ${'Q0FUUw=='.slice(0, 4).repeat(30)}` };
    fake.answer(
      toolReply({
        type: 'proposal',
        patientName: 'Juliana Rocha',
        patientPhone: null,
        workplaceId: who.place,
        localDate: '2026-12-10',
        localStart: '15:00',
        durationMinutes: null,
        dateFrom: 'weekday',
        screenshotText: `Consegue quinta às 15h? ${marker}`,
      }),
    );
    const start = testApp.logs().length;
    const first = await turn(who.cookies, {
      transcript: [],
      message: { image: shot, text: 'nota da dentista' },
    });
    expect(first.status).toBe(200);
    expect(first.text).not.toContain(marker);

    fake.answer(toolReply({ type: 'nothing' }));
    const asked = { role: 'assistant', question: { field: 'patientName', choices: [] } };
    await turn(who.cookies, {
      transcript: [{ role: 'dentist', image: shot }, asked],
      message: { image: shot },
    });
    await turn(who.cookies, { transcript: [], message: { text: 'obrigado!' } });

    const lines = testApp
      .logs()
      .slice(start)
      .filter((line) => line.msg === 'assistant.turn');
    expect(lines.map((line) => line.images)).toEqual([1, 2, 0]);

    const { resourceMetrics } = await reader.collect();
    const turns = resourceMetrics.scopeMetrics
      .flatMap((scope) => scope.metrics)
      .find((metric) => metric.descriptor.name === 'fairy.assistant.turns');
    const inputs = new Set(turns?.dataPoints.map((point) => point.attributes.input));
    expect(inputs).toEqual(new Set(['image', 'text']));

    const recorded = JSON.stringify([testApp.logs().slice(start), resourceMetrics]);
    for (const needle of [shot.data.slice(8, 40), marker, 'nota da dentista', 'Consegue quinta']) {
      expect(recorded, needle).not.toContain(needle);
    }
    expect(JSON.stringify(await everyRow())).not.toContain(marker);
  });
});
