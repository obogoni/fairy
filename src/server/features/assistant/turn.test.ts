import Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as z from 'zod/mini';
import { assistantTurnRequestSchema, type TranscriptEntry } from '../../../shared/assistant.js';
import { FakeProvider, findReply, toolReply } from '../../test-support/fake-assistant-provider.js';
import type { Found, TurnAgenda } from './agenda.js';
import type { ProviderReply } from './claude.provider.js';
import type { TurnContext } from './outcome.js';
import { nextTranscript, runTurn, TURN_BUDGET_MS, TurnFailure } from './turn.js';

const A = '0193a1b2-0000-7000-8000-00000000000a';
const context: TurnContext = {
  today: '2026-12-10',
  timeZone: 'America/Sao_Paulo',
  defaultDurationMinutes: 45,
  workplaces: [{ id: A, name: 'Odonto Centro' }],
};
const booking = {
  type: 'proposal',
  patientName: 'Pedro',
  workplaceId: A,
  localDate: '2026-12-11',
  localStart: '15:00',
  dateFrom: 'tomorrow',
};

function turn(provider: FakeProvider) {
  return runTurn({
    context,
    transcript: [],
    message: { text: 'marcar Pedro amanhã 15h' },
    provider,
  });
}

async function failure(promise: Promise<unknown>): Promise<TurnFailure> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof TurnFailure) {
      return error;
    }
    throw error;
  }
  throw new Error('the turn did not fail');
}

afterEach(() => {
  vi.useRealTimers();
});

describe('assistant turn', () => {
  it('one corrective call follows an outcome that does not parse, then the turn fails', async () => {
    // Fails once, then parses: one corrective call carrying the first answer and an error result.
    const once = new FakeProvider(
      toolReply({ type: 'proposal', durationMinutes: 'sessenta' }),
      toolReply(booking),
    );
    const result = await turn(once);
    expect(result.outcome).toMatchObject({ type: 'proposal' });
    expect(result).toMatchObject({ providerCalls: 2, inputTokens: 200, outputTokens: 40 });
    const second = once.requests[1];
    expect(second?.messages.at(-2)).toMatchObject({ role: 'assistant' });
    expect(second?.messages.at(-1)).toMatchObject({
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: 'toolu_test', is_error: true }],
    });

    // Fails twice: no third call.
    const twice = new FakeProvider(toolReply({ type: 'maybe' }));
    const error = await failure(turn(twice));
    expect(error.reason).toBe('unparsed');
    expect(twice.requests).toHaveLength(2);
    expect(error.usage.providerCalls).toBe(2);

    // No tool call at all is an outcome that does not parse.
    const text: ProviderReply = {
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: 'Olá!', citations: null }],
      usage: { input_tokens: 10, output_tokens: 2 },
    };
    const silent = new FakeProvider(text);
    expect((await failure(turn(silent))).reason).toBe('unparsed');
    expect(silent.requests).toHaveLength(2);
    expect(silent.requests[1]?.messages.at(-1)).toMatchObject({ role: 'user' });

    // A refusal ends the turn at once, with no corrective call.
    const refusal = new FakeProvider({ ...toolReply(booking), stop_reason: 'refusal' });
    expect((await failure(turn(refusal))).reason).toBe('refusal');
    expect(refusal.requests).toHaveLength(1);

    // A provider error ends it too.
    const broken = new FakeProvider(new Error('overloaded'));
    expect((await failure(turn(broken))).reason).toBe('provider_error');
  });

  it('the turn ends at 30 s, retries and the corrective call included', async () => {
    expect(TURN_BUDGET_MS).toBe(30_000);
    vi.useFakeTimers();

    // A provider that never answers and ignores the signal.
    let signal: AbortSignal | undefined;
    let timeout: number | undefined;
    const silent = {
      create: (
        _: Anthropic.MessageCreateParamsNonStreaming,
        options: { signal: AbortSignal; timeout: number },
      ) => {
        signal = options.signal;
        timeout = options.timeout;
        return new Promise<ProviderReply>(() => undefined);
      },
    };
    let settled: unknown = 'pending';
    const pending = runTurn({
      context,
      transcript: [],
      message: { text: 'oi' },
      provider: silent,
    }).then(
      () => (settled = 'answered'),
      (error: unknown) => (settled = error),
    );
    expect(timeout).toBe(30_000);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(settled).toBe('pending');
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(settled).toBeInstanceOf(TurnFailure);
    expect((settled as TurnFailure).reason).toBe('timeout');
    expect(signal?.aborted).toBe(true);

    // The corrective call gets only what is left of the budget, and the budget still ends it.
    let calls = 0;
    const timeouts: number[] = [];
    const slow = {
      create: (_: Anthropic.MessageCreateParamsNonStreaming, options: { timeout: number }) => {
        calls += 1;
        timeouts.push(options.timeout);
        if (calls === 1) {
          return new Promise<ProviderReply>((resolve) =>
            setTimeout(() => {
              resolve(toolReply({ type: 'maybe' }));
            }, 20_000),
          );
        }
        return new Promise<ProviderReply>(() => undefined);
      },
    };
    let ended: unknown = 'pending';
    const second = runTurn({
      context,
      transcript: [],
      message: { text: 'oi' },
      provider: slow,
    }).then(
      () => (ended = 'answered'),
      (error: unknown) => (ended = error),
    );
    await vi.advanceTimersByTimeAsync(20_000);
    expect(timeouts).toEqual([30_000, 10_000]);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(ended).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    await second;
    expect((ended as TurnFailure).reason).toBe('timeout');

    // A provider that stops when aborted, or on its own timeout at the budget's end, timed out too.
    const stopping = [
      {
        create: (_: Anthropic.MessageCreateParamsNonStreaming, options: { signal: AbortSignal }) =>
          new Promise<ProviderReply>((_resolve, reject) => {
            options.signal.addEventListener('abort', () => {
              reject(new Error('aborted'));
            });
          }),
      },
      {
        create: (_: Anthropic.MessageCreateParamsNonStreaming, options: { timeout: number }) =>
          new Promise<ProviderReply>((_resolve, reject) =>
            setTimeout(() => {
              reject(new Error('request timed out'));
            }, options.timeout),
          ),
      },
    ];
    for (const provider of stopping) {
      let stopped: unknown = 'pending';
      const run = runTurn({ context, transcript: [], message: { text: 'oi' }, provider }).then(
        () => (stopped = 'answered'),
        (error: unknown) => (stopped = error),
      );
      await vi.advanceTimersByTimeAsync(30_000);
      await run;
      expect((stopped as TurnFailure).reason).toBe('timeout');
    }
  });

  it("a date chosen from today's-weekday question is proposed, not asked again", async () => {
    const asked = {
      role: 'assistant' as const,
      question: { field: 'localDate' as const, choices: ['2026-12-10', '2026-12-17'] },
    };
    const quinta = { text: 'marcar Pedro quinta 15h' };
    const proposal = { ...booking, localDate: '2026-12-17', dateFrom: 'weekday' };

    const chosen = await runTurn({
      context,
      transcript: [{ role: 'dentist', ...quinta }, asked],
      message: { choice: '2026-12-17' },
      provider: new FakeProvider(toolReply(proposal)),
    });
    expect(chosen.outcome).toMatchObject({
      type: 'proposal',
      proposal: { localDate: '2026-12-17', localStart: '15:00' },
    });

    // The same weekday-only proposal is still asked when nothing was chosen.
    const typed = await runTurn({
      context,
      transcript: [],
      message: quinta,
      provider: new FakeProvider(toolReply(proposal)),
    });
    expect(typed.outcome).toEqual({
      type: 'question',
      field: 'localDate',
      choices: ['2026-12-10', '2026-12-17'],
    });

    // A choice that is not the proposed date changes nothing.
    const other = await runTurn({
      context,
      transcript: [{ role: 'dentist', ...quinta }, asked],
      message: { choice: '2026-12-10' },
      provider: new FakeProvider(toolReply(proposal)),
    });
    expect(other.outcome).toMatchObject({ type: 'question', field: 'localDate' });
  });

  it("a weekday proposal without dateFrom gets the corrective call, not past today's-weekday rule", async () => {
    const unlabelled = { ...booking, localDate: '2026-12-10', dateFrom: undefined };
    const provider = new FakeProvider(
      toolReply(unlabelled),
      toolReply({ ...unlabelled, dateFrom: 'weekday' }),
    );
    const result = await turn(provider);
    expect(provider.requests).toHaveLength(2);
    expect(result.outcome).toEqual({
      type: 'question',
      field: 'localDate',
      choices: ['2026-12-10', '2026-12-17'],
    });

    // Labelled wrong twice: the turn fails rather than propose.
    const twice = new FakeProvider(toolReply(unlabelled));
    expect((await failure(turn(twice))).reason).toBe('unparsed');
  });

  it('past 12 entries a question becomes nothing, so the next turn is never refused', async () => {
    const asked = { type: 'question', field: 'patientName', choices: [] };
    /** `count` entries ending in a question, as the endpoint accepts them. */
    const transcript = (count: number): TranscriptEntry[] =>
      Array.from({ length: count }, (_, index) =>
        (count - index) % 2 === 1
          ? { role: 'assistant', question: { field: 'patientName', choices: [] } }
          : { role: 'dentist', text: `mensagem ${String(index)}` },
      );
    const at = async (count: number, answer: unknown) => {
      const sent = transcript(count);
      const message = { text: 'Pedro' };
      const result = await runTurn({
        context,
        transcript: sent,
        message,
        provider: new FakeProvider(toolReply(answer)),
      });
      return { sent, message, outcome: result.outcome };
    };

    for (const count of [11, 12]) {
      expect((await at(count, asked)).outcome, String(count)).toEqual({ type: 'nothing' });
    }
    const ten = await at(10, asked);
    expect(ten.outcome).toEqual({ type: 'question', field: 'patientName', choices: [] });
    const next = nextTranscript(ten.sent, ten.message, ten.outcome);
    expect(next).toHaveLength(12);
    expect(
      z.safeParse(assistantTurnRequestSchema, { transcript: next, message: { text: 'x' } }).success,
    ).toBe(true);

    expect((await at(12, booking)).outcome).toMatchObject({ type: 'proposal' });
    expect((await at(12, { type: 'nothing' })).outcome).toEqual({ type: 'nothing' });
  });

  it("today's weekday named alone is asked whatever the model labels it", async () => {
    // Monday 14 December 2026, one place.
    const monday: TurnContext = { ...context, today: '2026-12-14' };
    const nextMonday = { ...booking, localDate: '2026-12-21', localStart: '16:00' };
    const reply = async (
      text: string,
      answer: Record<string, unknown>,
      transcript: TranscriptEntry[] = [],
    ) =>
      (
        await runTurn({
          context: monday,
          transcript,
          message: { text },
          provider: new FakeProvider(toolReply(answer)),
        })
      ).outcome;
    const asked = { type: 'question', field: 'localDate', choices: ['2026-12-14', '2026-12-21'] };

    for (const dateFrom of ['date', 'next_weekday', 'other', 'weekday']) {
      expect(
        await reply('Vitor Exemplo segunda 16h', { ...nextMonday, dateFrom }),
        dateFrom,
      ).toEqual(asked);
    }
    expect(await reply('Vitor SEGUNDA-FEIRA às 16h', { ...nextMonday, dateFrom: 'date' })).toEqual(
      asked,
    );
    // Said in an earlier turn, answered by the name now.
    const earlier: TranscriptEntry[] = [
      { role: 'dentist', text: 'segunda às 16h' },
      { role: 'assistant', question: { field: 'patientName', choices: [] } },
    ];
    expect(await reply('Vitor Exemplo', { ...nextMonday, dateFrom: 'date' }, earlier)).toEqual(
      asked,
    );
    // Accents: "terça" on a Tuesday.
    const tuesday = await runTurn({
      context: { ...context, today: '2026-12-15' },
      transcript: [],
      message: { text: 'Vitor terça 16h' },
      provider: new FakeProvider(
        toolReply({ ...nextMonday, localDate: '2026-12-22', dateFrom: 'date' }),
      ),
    });
    expect(tuesday.outcome).toEqual({
      type: 'question',
      field: 'localDate',
      choices: ['2026-12-15', '2026-12-22'],
    });

    // Next week said, another date said, or another weekday: proposed.
    for (const text of [
      'Vitor segunda que vem 16h',
      'Vitor próxima segunda 16h',
      'Vitor segunda dia 21 às 16h',
      'Vitor segunda, 21/12, 16h',
    ]) {
      expect(await reply(text, { ...nextMonday, dateFrom: 'date' }), text).toMatchObject({
        type: 'proposal',
        proposal: { localDate: '2026-12-21' },
      });
    }
    expect(
      await reply('Vitor hoje, segunda, 16h', {
        ...nextMonday,
        localDate: '2026-12-14',
        dateFrom: 'today',
      }),
    ).toMatchObject({
      type: 'proposal',
      proposal: { localDate: '2026-12-14' },
    });
    expect(
      await reply('Vitor quarta 16h', { ...nextMonday, localDate: '2026-12-16', dateFrom: 'date' }),
    ).toMatchObject({
      type: 'proposal',
      proposal: { localDate: '2026-12-16' },
    });
  });

  it("with two or more places a proposal's place must be named or chosen", async () => {
    const CENTRO = '0193a1b2-0000-7000-8000-0000000000c1';
    const BELA = '0193a1b2-0000-7000-8000-0000000000c2';
    const two: TurnContext = {
      ...context,
      workplaces: [
        { id: CENTRO, name: 'Odonto Centro' },
        { id: BELA, name: 'Clínica Bela Vista' },
      ],
    };
    const at = (workplaceId: string) => ({ ...booking, workplaceId });
    const reply = async (
      message: { text: string } | { choice: string },
      answer: Record<string, unknown>,
      transcript: TranscriptEntry[] = [],
      where: TurnContext = two,
    ) =>
      (
        await runTurn({
          context: where,
          transcript,
          message,
          provider: new FakeProvider(toolReply(answer)),
        })
      ).outcome;
    const asked = { type: 'question', field: 'workplaceId', choices: [CENTRO, BELA] };

    // A place the tenant does not have, or none named: asked, whatever the model chose.
    expect(await reply({ text: 'Bruno amanhã 15h na clínica do Shopping' }, at(BELA))).toEqual(
      asked,
    );
    expect(await reply({ text: 'Bruno amanhã 15h' }, at(CENTRO))).toEqual(asked);
    expect(await reply({ text: 'Bruno amanhã 15h na Odonto Sul' }, at(CENTRO))).toEqual(asked);

    // Named by a word of its own, in any case or accent, now or earlier; or chosen.
    for (const text of [
      'Bruno amanhã 15h na Bela Vista',
      'bruno amanha 15h NA BELA VISTA',
      'Bruno amanhã 15h, vista',
    ]) {
      expect(await reply({ text }, at(BELA)), text).toMatchObject({ type: 'proposal' });
    }
    expect(await reply({ text: 'Bruno amanhã 15h no centro' }, at(CENTRO))).toMatchObject({
      type: 'proposal',
      proposal: { workplaceId: CENTRO },
    });
    const earlier: TranscriptEntry[] = [
      { role: 'dentist', text: 'amanhã 15h no Centro' },
      { role: 'assistant', question: { field: 'patientName', choices: [] } },
    ];
    expect(await reply({ text: 'Bruno' }, at(CENTRO), earlier)).toMatchObject({ type: 'proposal' });
    const chose: TranscriptEntry[] = [
      { role: 'dentist', text: 'Bruno amanhã 15h' },
      { role: 'assistant', question: { field: 'workplaceId', choices: [CENTRO, BELA] } },
    ];
    expect(await reply({ choice: BELA }, at(BELA), chose)).toMatchObject({
      type: 'proposal',
      proposal: { workplaceId: BELA },
    });

    // One place, or a name with no word of its own: nothing to check.
    expect(await reply({ text: 'Bruno amanhã 15h' }, booking, [], context)).toMatchObject({
      type: 'proposal',
    });
    const generic: TurnContext = {
      ...context,
      workplaces: [
        { id: CENTRO, name: 'Consultório' },
        { id: BELA, name: 'Clínica Bela Vista' },
      ],
    };
    expect(await reply({ text: 'Bruno amanhã 15h' }, at(CENTRO), [], generic)).toMatchObject({
      type: 'proposal',
    });
  });

  it('MC-16 runs at most 3 searches, then offers only the outcome tool', async () => {
    const searched: string[] = [];
    const agenda: TurnAgenda = {
      find: (query) => {
        searched.push(query.name);
        return Promise.resolve<Found[]>([]);
      },
      get: () => Promise.resolve(undefined),
    };
    const provider = new FakeProvider(
      findReply({ name: 'Juliana' }),
      findReply({ name: 'Juliana Rocha' }),
      findReply({ name: 'Ju' }),
      toolReply({ type: 'question', field: 'appointmentId', choices: [] }),
    );

    const result = await runTurn({
      context,
      agenda,
      transcript: [],
      message: { text: 'remarcar a Juliana' },
      provider,
    });

    expect(searched).toEqual(['Juliana', 'Juliana Rocha', 'Ju']);
    expect(result).toMatchObject({ providerCalls: 4, searches: 3 });
    expect(provider.requests.slice(0, 3).map((request) => request.tool_choice)).toEqual([
      { type: 'any', disable_parallel_tool_use: true },
      { type: 'any', disable_parallel_tool_use: true },
      { type: 'any', disable_parallel_tool_use: true },
    ]);
    expect(provider.requests[3]?.tool_choice).toEqual({ type: 'tool', name: 'outcome' });
    expect(result.outcome).toEqual({ type: 'question', field: 'appointmentId', choices: [] });
  });

  it('MC-16 a fourth search call is not run: the turn corrects it once, then fails', async () => {
    const searched: string[] = [];
    const agenda: TurnAgenda = {
      find: (query) => {
        searched.push(query.name);
        return Promise.resolve<Found[]>([]);
      },
      get: () => Promise.resolve(undefined),
    };
    const provider = new FakeProvider(findReply({ name: 'Juliana' }));

    const failed = await failure(
      runTurn({ context, agenda, transcript: [], message: { text: 'remarcar' }, provider }),
    );

    expect(failed.reason).toBe('unparsed');
    expect(searched).toHaveLength(3);
    expect(failed.usage).toMatchObject({ providerCalls: 5, searches: 3 });
  });

  describe("SHOT-30 a screenshot's transcribed words reach the word checks", () => {
    const CENTRO = '0193a1b2-0000-7000-8000-0000000000c1';
    const BELA = '0193a1b2-0000-7000-8000-0000000000c2';
    // Monday 14 December 2026, two places.
    const monday: TurnContext = {
      ...context,
      today: '2026-12-14',
      workplaces: [
        { id: CENTRO, name: 'Odonto Centro' },
        { id: BELA, name: 'Clínica Bela Vista' },
      ],
    };
    const image = { mediaType: 'image/jpeg' as const, data: '/9j/4AAQSkZJRg==' };
    const proposal = {
      type: 'proposal',
      patientName: 'Juliana Rocha',
      workplaceId: BELA,
      localDate: '2026-12-21',
      localStart: '16:00',
      dateFrom: 'date',
    };
    const read = async (answer: Record<string, unknown>, message: object = { image }) =>
      runTurn({
        context: monday,
        transcript: [],
        message: message as never,
        provider: new FakeProvider(toolReply(answer)),
      });

    it("SHOT-30 today's weekday named alone in the chat is asked, whatever the model labels it", async () => {
      const { outcome } = await read({
        ...proposal,
        screenshotText: 'Oi doutora! Consegue segunda às 16h na Bela Vista?',
      });
      expect(outcome).toEqual({
        type: 'question',
        field: 'localDate',
        choices: ['2026-12-14', '2026-12-21'],
      });
    });

    it('SHOT-30 a place the chat names is kept; one it does not name is asked', async () => {
      const named = await read({
        ...proposal,
        dateFrom: 'next_weekday',
        screenshotText: 'Consegue segunda que vem às 16h na Bela Vista?',
      });
      expect(named.outcome).toMatchObject({
        type: 'proposal',
        proposal: { workplaceId: BELA, localDate: '2026-12-21' },
      });

      const unnamed = await read({
        ...proposal,
        dateFrom: 'next_weekday',
        screenshotText: 'Consegue segunda que vem às 16h?',
      });
      expect(unnamed.outcome).toMatchObject({ type: 'question', field: 'workplaceId' });
    });

    it('SHOT-30 a transcription in a conversation with no screenshot is ignored', async () => {
      const { outcome } = await read(
        {
          ...proposal,
          dateFrom: 'next_weekday',
          screenshotText: 'Consegue segunda que vem às 16h na Bela Vista?',
        },
        { text: 'Juliana segunda que vem 16h' },
      );
      expect(outcome).toMatchObject({ type: 'question', field: 'workplaceId' });
    });

    it('SHOT-30 the transcription is never returned to the client', async () => {
      const said = 'Consegue segunda que vem às 16h na Bela Vista? TRANSCRITO-7731';
      const result = await read({ ...proposal, dateFrom: 'next_weekday', screenshotText: said });
      expect(result.outcome.type).toBe('proposal');
      const next = nextTranscript([], { image }, result.outcome);
      expect(JSON.stringify({ result, next })).not.toContain('TRANSCRITO-7731');
    });
  });
});
