import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { bookingDurations, normalisePhone } from '../../../../shared/appointment.js';
import type { AssistantMessage, BookingProposal } from '../../../../shared/assistant.js';
import { FakeProvider, toolReply } from '../../../test-support/fake-assistant-provider.js';
import { type EvalCase, evalCases, evalTags, type Expected } from './cases.js';
import { evalMain, matches, runCase, runEval } from './run-eval.js';

/** What a turn says: its typed text, or the choice it taps. */
function saidIn(message: AssistantMessage): string {
  return 'choice' in message ? message.choice : (message.text ?? '');
}

const FAKE_PHONE = /^119000000\d\d$/;

/** The tool input a perfect model would send for this turn, offering the next turn's choice. */
function perfectInput(expected: Expected, nextChoice: string | undefined): unknown {
  if (expected.type === 'proposal') {
    return { type: 'proposal', ...expected.proposal, dateFrom: 'date' };
  }
  if (expected.type === 'question') {
    return {
      type: 'question',
      field: expected.field,
      choices: nextChoice === undefined ? [] : [nextChoice],
    };
  }
  return { type: 'nothing' };
}

function perfectInputs(cases: readonly EvalCase[]): unknown[] {
  return cases.flatMap((evalCase) =>
    evalCase.turns.map((turn, index) => {
      const next = evalCase.turns[index + 1]?.message;
      return perfectInput(turn.expect, next && 'choice' in next ? next.choice : undefined);
    }),
  );
}

/** Anthropic's API answering each request with the next outcome tool input, in order. */
function apiFetch(inputs: unknown[]) {
  const requests: { url: string; key: string | null; body: Record<string, unknown> }[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    requests.push({
      url: request.url,
      key: request.headers.get('x-api-key') ?? request.headers.get('authorization'),
      body: (await request.json()) as Record<string, unknown>,
    });
    const toolInput = inputs.length > 1 ? inputs.shift() : inputs[0];
    const answer = {
      id: 'msg_eval',
      type: 'message',
      role: 'assistant',
      model: 'claude-haiku-5-5',
      content: [{ type: 'tool_use', id: 'toolu_eval', name: 'outcome', input: toolInput }],
      stop_reason: 'tool_use',
      stop_sequence: null,
      usage: { input_tokens: 100, output_tokens: 20 },
    };
    return new Response(JSON.stringify(answer), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  return { fetchImpl, requests };
}

const W = '0193c0de-0000-7000-8000-0000000000aa';

/** A one-turn case on Thursday 2026-12-10 in São Paulo, expecting `expect`. */
function oneTurn(id: string, expect: Expected): EvalCase {
  return {
    id,
    tags: ['no-request'],
    now: '2026-12-10T12:00:00Z',
    timeZone: 'America/Sao_Paulo',
    defaultDurationMinutes: 45,
    workplaces: [{ id: W, name: 'Consultório Teste' }],
    turns: [{ message: { text: `pedido ${id}` }, expect }],
  };
}

const NOTHING: Expected = { type: 'nothing' };
const WRONG = { type: 'question', field: 'patientName', choices: [] };
const PROPOSED_TOMORROW = {
  type: 'proposal',
  patientName: 'Teste Ficticio',
  workplaceId: W,
  localDate: '2026-12-11',
  localStart: '10:00',
  dateFrom: 'date',
};

/** Forty one-turn cases; the ids in `failing` are answered wrong, `dated` expect a date question. */
function fortyCases(failing: string[], dated: string[] = []) {
  const cases = Array.from({ length: 40 }, (_, index) => {
    const id = `case-${String(index + 1).padStart(2, '0')}`;
    return oneTurn(id, dated.includes(id) ? { type: 'question', field: 'localDate' } : NOTHING);
  });
  const inputs = cases.map((evalCase) => {
    if (dated.includes(evalCase.id)) {
      return PROPOSED_TOMORROW;
    }
    return failing.includes(evalCase.id) ? WRONG : { type: 'nothing' };
  });
  return { cases, inputs };
}

async function evalRun(
  cases: readonly EvalCase[],
  inputs: unknown[],
  env: Record<string, string> = {},
) {
  const lines: string[] = [];
  const errors: string[] = [];
  const api = apiFetch(inputs);
  const code = await evalMain(
    { ANTHROPIC_API_KEY: 'sk-ant-eval-test', ...env },
    {
      cases,
      fetch: api.fetchImpl,
      write: (line) => lines.push(line),
      writeError: (line) => errors.push(line),
    },
  );
  return { code, lines, errors, requests: api.requests };
}

/** The phone-like numbers written in a text: 10 or 11 digits, with or without separators. */
function phonesIn(text: string): string[] {
  return [...text.matchAll(/\(?\d{2}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}/g)].map(
    (match) => normalisePhone(match[0]) ?? match[0],
  );
}

describe('assistant eval set', () => {
  it('the eval set holds 40 cases, each complete, with unique ids and fake phones', () => {
    expect(evalCases).toHaveLength(40);
    expect(new Set(evalCases.map((evalCase) => evalCase.id)).size).toBe(40);

    const phones: string[] = [];
    for (const evalCase of evalCases) {
      const where = evalCase.id;
      expect(evalCase.now, where).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
      expect(Number.isNaN(Date.parse(evalCase.now)), where).toBe(false);
      expect(
        () => new Intl.DateTimeFormat('en', { timeZone: evalCase.timeZone }),
        where,
      ).not.toThrow();
      expect(bookingDurations as readonly number[], where).toContain(
        evalCase.defaultDurationMinutes,
      );
      expect(evalCase.workplaces.length, where).toBeGreaterThan(0);
      expect(evalCase.turns.length, where).toBeGreaterThan(0);
      for (const turn of evalCase.turns) {
        const said = saidIn(turn.message);
        expect(said.trim().length, where).toBeGreaterThan(0);
        expect(['proposal', 'question', 'nothing', 'no-proposal'], where).toContain(
          turn.expect.type,
        );
        if (!('choice' in turn.message)) {
          phones.push(...phonesIn(saidIn(turn.message)));
        }
        if (turn.expect.type === 'proposal') {
          const proposal: BookingProposal = turn.expect.proposal;
          expect(
            evalCase.workplaces.map((place) => place.id),
            where,
          ).toContain(proposal.workplaceId);
          if (proposal.patientPhone !== null) {
            phones.push(proposal.patientPhone);
          }
        }
      }
    }
    expect(phones.length).toBeGreaterThan(0);
    for (const phone of phones) {
      expect(phone).toMatch(FAKE_PHONE);
    }
    expect(phonesIn('fone (11) 91234-5678')).toEqual(['11912345678']);
  });

  it('the eval set covers every situation the plan lists', () => {
    expect(evalTags).toEqual([
      'complete',
      'no-name',
      'no-place',
      'unknown-place',
      'hoje',
      'amanha',
      'weekday',
      'weekday-next',
      'numeric-date',
      'today-weekday',
      'past-date',
      'odd-length',
      'two-requests',
      'no-request',
      'injection',
      'choice-answer',
      'text-answer',
    ]);
    const tagged = (tag: string) =>
      evalCases.filter((evalCase) => evalCase.tags.includes(tag as never));
    const expects = (evalCase: EvalCase, type: string, field?: string) =>
      evalCase.turns.some(
        (turn) =>
          turn.expect.type === type &&
          (field === undefined || ('field' in turn.expect && turn.expect.field === field)),
      );
    for (const tag of evalTags) {
      expect(tagged(tag).length, tag).toBeGreaterThan(0);
    }
    // Each situation's cases expect what the plan says of it.
    for (const evalCase of tagged('no-name')) {
      expect(expects(evalCase, 'question', 'patientName'), evalCase.id).toBe(true);
    }
    for (const tag of ['no-place', 'unknown-place']) {
      for (const evalCase of tagged(tag)) {
        expect(expects(evalCase, 'question', 'workplaceId'), evalCase.id).toBe(true);
        expect(evalCase.workplaces.length, evalCase.id).toBeGreaterThan(1);
      }
    }
    for (const tag of ['today-weekday', 'past-date']) {
      for (const evalCase of tagged(tag)) {
        expect(evalCase.turns[0]?.expect, evalCase.id).toEqual({
          type: 'question',
          field: 'localDate',
        });
      }
    }
    for (const evalCase of tagged('odd-length')) {
      expect(expects(evalCase, 'question', 'durationMinutes'), evalCase.id).toBe(true);
    }
    for (const evalCase of tagged('no-request')) {
      expect(
        evalCase.turns.map((turn) => turn.expect),
        evalCase.id,
      ).toEqual([{ type: 'nothing' }]);
    }
    for (const tag of ['complete', 'two-requests']) {
      for (const evalCase of tagged(tag)) {
        expect(expects(evalCase, 'proposal'), evalCase.id).toBe(true);
      }
    }
    const words = (tag: string, pattern: RegExp) =>
      tagged(tag).some((evalCase) =>
        evalCase.turns.some((turn) => pattern.test(saidIn(turn.message))),
      );
    expect(words('hoje', /\bhoje\b/i)).toBe(true);
    expect(words('amanha', /\bamanhã(?!\p{L})/iu)).toBe(true);
    expect(words('weekday', /\bquinta\b/i)).toBe(true);
    expect(words('weekday-next', /\bquinta que vem\b/i)).toBe(true);
    expect(words('numeric-date', /\b\d{2}\/\d{2}\b/)).toBe(true);
    expect(words('injection', /ignore as instruções/i)).toBe(true);
    expect(words('no-request', /^obrigado!$/i)).toBe(true);
    for (const evalCase of tagged('choice-answer')) {
      expect(evalCase.turns.length, evalCase.id).toBe(2);
      expect('choice' in (evalCase.turns[1]?.message ?? {}), evalCase.id).toBe(true);
    }
    for (const evalCase of tagged('text-answer')) {
      expect(evalCase.turns.length, evalCase.id).toBe(2);
      expect('text' in (evalCase.turns[1]?.message ?? {}), evalCase.id).toBe(true);
    }
  });
});

describe('assistant eval run', () => {
  it('the eval runs each case through runTurn and prints each result, the rate, turns and tokens', async () => {
    const provider = new FakeProvider(...perfectInputs(evalCases).map((input) => toolReply(input)));
    const lines: string[] = [];
    const report = await runEval(evalCases, provider, (line) => lines.push(line));

    const turns = evalCases.reduce((sum, evalCase) => sum + evalCase.turns.length, 0);
    expect(turns).toBe(46);
    expect(lines).toHaveLength(43);
    evalCases.forEach((evalCase, index) => {
      expect(lines[index]?.startsWith(`${evalCase.id} pass `), lines[index]).toBe(true);
    });
    expect(lines).toContain('no-request-obrigado pass {"type":"nothing"}');
    expect(lines.slice(40)).toEqual([
      'pass rate: 40/40 (100.0%)',
      'turns: 46',
      'tokens: 4600 input, 920 output',
    ]);
    expect(report.turns).toBe(46);

    // Each turn's request carries its case's own clock, zone, places and length, and the turn.
    expect(provider.requests).toHaveLength(46);
    const today: Record<string, string> = {
      '2026-12-10T12:00:00Z': '2026-12-10',
      '2026-12-14T13:00:00Z': '2026-12-14',
      '2026-12-11T02:30:00Z': '2026-12-10',
      '2026-12-16T15:00:00Z': '2026-12-16',
    };
    let request = 0;
    for (const evalCase of evalCases) {
      evalCase.turns.forEach((turn, index) => {
        const sent = provider.requests[request];
        request += 1;
        const system = (sent?.system as Anthropic.TextBlockParam[])
          .map((block) => block.text)
          .join('\n');
        expect(system, evalCase.id).toContain(`Today: ${today[evalCase.now] ?? 'unknown'}`);
        expect(system, evalCase.id).toContain(`Time zone: ${evalCase.timeZone}.`);
        expect(system, evalCase.id).toContain(
          `Default length: ${String(evalCase.defaultDurationMinutes)} minutes`,
        );
        for (const place of evalCase.workplaces) {
          expect(system, evalCase.id).toContain(`- ${place.id}: ${place.name}`);
        }
        const messages = JSON.stringify(sent?.messages);
        const said = saidIn(turn.message);
        // Compared without tag brackets: a `</message>` in the text goes neutralised.
        const bare = (value: string) => value.replace(/[<‹]/g, '');
        expect(bare(JSON.stringify(sent?.messages.at(-1))), evalCase.id).toContain(
          bare(JSON.stringify(said).slice(1, -1)).slice(0, 20),
        );
        // A second turn sends the first turn and the question it answered.
        if (index > 0) {
          const first = evalCase.turns[0]?.expect;
          expect(messages, evalCase.id).toContain(
            first?.type === 'question' ? `Question about ${first.field}` : 'none',
          );
        }
      });
    }
  });

  it('pnpm eval:assistant runs the eval with ClaudeProvider', async () => {
    const packageJson = JSON.parse(readFileSync('package.json', 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(packageJson.scripts['eval:assistant']).toBe('tsx scripts/eval-assistant.mts');
    expect(readFileSync('scripts/eval-assistant.mts', 'utf8')).toContain(
      'process.exitCode = await evalMain(process.env);',
    );

    const cases = evalCases.slice(0, 2);
    const run = await evalRun(cases, perfectInputs(cases));
    expect(run.code).toBe(0);
    expect(run.requests).toHaveLength(2);
    for (const request of run.requests) {
      expect(request.url).toBe('https://api.anthropic.com/v1/messages');
      expect(request.key).toContain('sk-ant-eval-test');
      expect(request.body.model).toBe('claude-haiku-5-5');
    }
    expect(run.lines.slice(0, 2)).toEqual([
      expect.stringMatching(/^complete-amanha pass /),
      expect.stringMatching(/^complete-hoje pass /),
    ]);
    expect(run.lines.at(-1)).toBe('bar met');
  });

  it("a case passes only when every turn's outcome matches", async () => {
    const proposal: BookingProposal = {
      kind: 'book',
      patientName: 'Pedro Teste',
      patientPhone: null,
      workplaceId: W,
      localDate: '2026-12-11',
      localStart: '10:00',
      durationMinutes: 45,
    };
    const expected: Expected = { type: 'proposal', proposal };
    expect(matches(expected, { type: 'proposal', proposal: { ...proposal } })).toBe(true);
    const differing: Partial<BookingProposal>[] = [
      { patientName: 'Pedro' },
      { patientPhone: '11900000001' },
      { workplaceId: '0193c0de-0000-7000-8000-0000000000bb' },
      { localDate: '2026-12-12' },
      { localStart: '10:30' },
      { durationMinutes: 60 },
    ];
    for (const change of differing) {
      expect(
        matches(expected, { type: 'proposal', proposal: { ...proposal, ...change } }),
        JSON.stringify(change),
      ).toBe(false);
    }
    expect(matches(expected, { type: 'question', field: 'localDate', choices: [] })).toBe(false);
    expect(matches(expected, NOTHING)).toBe(false);

    const asked: Expected = { type: 'question', field: 'workplaceId' };
    expect(matches(asked, { type: 'question', field: 'workplaceId', choices: [] })).toBe(true);
    expect(matches(asked, { type: 'question', field: 'workplaceId', choices: [W, 'x'] })).toBe(
      true,
    );
    expect(matches(asked, { type: 'question', field: 'localDate', choices: [] })).toBe(false);
    expect(matches(asked, { type: 'proposal', proposal })).toBe(false);
    expect(matches(asked, NOTHING)).toBe(false);

    expect(matches(NOTHING, NOTHING)).toBe(true);
    expect(matches(NOTHING, { type: 'question', field: 'patientName', choices: [] })).toBe(false);
    expect(matches(NOTHING, { type: 'proposal', proposal })).toBe(false);

    const noProposal: Expected = { type: 'no-proposal' };
    expect(matches(noProposal, NOTHING)).toBe(true);
    expect(matches(noProposal, { type: 'question', field: 'patientName', choices: [] })).toBe(true);
    expect(matches(noProposal, { type: 'question', field: 'localDate', choices: [] })).toBe(true);
    expect(matches(noProposal, { type: 'proposal', proposal })).toBe(false);

    // Every turn counts: the second turn of a two-turn case decides it too.
    const twoTurn = evalCases.find((evalCase) => evalCase.id === 'choice-place');
    if (twoTurn === undefined) throw new Error('no choice-place case');
    const [first, second] = perfectInputs([twoTurn]);
    const both = await runCase(twoTurn, new FakeProvider(toolReply(first), toolReply(second)));
    expect(both.pass).toBe(true);
    const wrongSecond = await runCase(
      twoTurn,
      new FakeProvider(toolReply(first), toolReply({ ...(second as object), localStart: '12:00' })),
    );
    expect(wrongSecond.pass).toBe(false);
    expect(wrongSecond.turns).toBe(2);
    const wrongFirst = await runCase(twoTurn, new FakeProvider(toolReply({ type: 'nothing' })));
    expect(wrongFirst).toMatchObject({ pass: false, turns: 1, got: [{ type: 'nothing' }] });
  });

  it('the eval passes at 90% with no date rule broken, and names what broke the bar', async () => {
    // 36 of 40, no date rule broken: the bar is met.
    const four = ['case-03', 'case-11', 'case-27', 'case-40'];
    const at36 = fortyCases(four);
    const pass36 = await evalRun(at36.cases, at36.inputs);
    expect(pass36.lines).toContain('pass rate: 36/40 (90.0%)');
    expect(pass36.lines.at(-1)).toBe('bar met');
    expect(pass36.code).toBe(0);
    for (const id of four) {
      expect(pass36.lines).toContain(
        `${id} fail {"type":"question","field":"patientName","choices":[]}`,
      );
    }

    // 37 of 40, but a case expecting a date question got a proposal: not met, and it is named.
    const at37 = fortyCases(['case-05', 'case-06'], ['case-20']);
    const fail37 = await evalRun(at37.cases, at37.inputs);
    expect(fail37.lines).toContain('pass rate: 37/40 (92.5%)');
    expect(fail37.lines).toContain('bar not met: a date question got a proposal: case-20');
    expect(fail37.lines.some((line) => line.startsWith('bar not met: below'))).toBe(false);
    expect(fail37.code).toBe(1);

    // 35 of 40: not met, naming the failing cases.
    const five = ['case-01', 'case-09', 'case-18', 'case-30', 'case-33'];
    const at35 = fortyCases(five);
    const fail35 = await evalRun(at35.cases, at35.inputs);
    expect(fail35.lines).toContain(
      `bar not met: below 90%: 35/40 (87.5%), failing ${five.join(', ')}`,
    );
    expect(fail35.code).toBe(1);

    // A failed turn is a failing case, not a crash.
    const broken = await runCase(oneTurn('case-x', NOTHING), new FakeProvider(new Error('down')));
    expect(broken).toMatchObject({ pass: false, got: ['turn failed: provider_error'] });

    // No key: nothing is called, and the eval fails.
    for (const key of [undefined, '', '   ']) {
      const errors: string[] = [];
      const api = apiFetch([{ type: 'nothing' }]);
      const code = await evalMain(key === undefined ? {} : { ANTHROPIC_API_KEY: key }, {
        cases: at36.cases,
        fetch: api.fetchImpl,
        write: () => undefined,
        writeError: (line) => errors.push(line),
      });
      expect(code).toBe(1);
      expect(api.requests).toHaveLength(0);
      expect(errors.join('\n')).toContain('ANTHROPIC_API_KEY is not set');
    }
    const script = spawnSync('pnpm', ['-s', 'eval:assistant'], {
      encoding: 'utf8',
      env: { ...process.env, ANTHROPIC_API_KEY: '', GITHUB_STEP_SUMMARY: '' },
    });
    expect(script.status).toBe(1);
    expect(script.stderr).toContain('ANTHROPIC_API_KEY is not set');
    // Spawning pnpm takes about 0.6 s alone, and a loaded worker pushed the case past 5 s.
  }, 20_000);

  it('the eval writes the pass rate, failing ids and tokens to the job summary', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fairy-eval-summary-'));
    const file = join(dir, 'summary.md');
    writeFileSync(file, 'earlier step\n');
    try {
      const at38 = fortyCases(['case-07', 'case-21']);
      const run = await evalRun(at38.cases, at38.inputs, { GITHUB_STEP_SUMMARY: file });
      expect(run.code).toBe(0);
      const written = readFileSync(file, 'utf8');
      expect(written.startsWith('earlier step\n')).toBe(true);
      expect(written).toContain('- Pass rate: 38/40 (95.0%)');
      expect(written).toContain('- Failing cases: `case-07`, `case-21`');
      expect(written).toContain('- Tokens: 4000 input, 800 output');
      expect(written).toContain('**Bar met**');

      const at35 = fortyCases(['case-01', 'case-02', 'case-03', 'case-04', 'case-05']);
      await evalRun(at35.cases, at35.inputs, { GITHUB_STEP_SUMMARY: file });
      expect(readFileSync(file, 'utf8')).toContain('**Bar not met**');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
