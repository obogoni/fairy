import { appendFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import type { AssistantOutcome, TranscriptEntry } from '../../../../shared/assistant.js';
import { todayIn } from '../../../../shared/local-date.js';
import { type AssistantProvider, ClaudeProvider } from '../claude.provider.js';
import type { TurnContext } from '../outcome.js';
import { nextTranscript, runTurn, TurnFailure } from '../turn.js';
import { fixedAgenda } from '../agenda.js';
import type { EvalCase, Expected } from './cases.js';
import { everyEvalCase } from './screenshot-cases.js';

/** At least 9 cases in 10 must pass (D7, AC 30): 49 of 54. */
function meetsBar(passed: number, total: number): boolean {
  return total > 0 && passed * 10 >= total * 9;
}

export interface TurnUsed {
  turns: number;
  inputTokens: number;
  outputTokens: number;
}

export interface CaseResult extends TurnUsed {
  id: string;
  pass: boolean;
  /** What each turn made answered, or why it ended without an outcome. */
  got: (AssistantOutcome | string)[];
  /** A turn expected a question on `localDate` and got a proposal (AD-028). */
  dateRuleBroken: boolean;
}

export interface EvalReport extends TurnUsed {
  results: CaseResult[];
}

export interface Verdict {
  ok: boolean;
  /** Why the bar was not met, naming the cases; empty when it was. */
  reasons: string[];
}

/** A case's agenda as the endpoint reads it under the tenant, from the case's own clock. */
export function contextOf(evalCase: EvalCase): TurnContext {
  return {
    today: todayIn(evalCase.timeZone, new Date(evalCase.now)),
    timeZone: evalCase.timeZone,
    defaultDurationMinutes: evalCase.defaultDurationMinutes,
    workplaces: evalCase.workplaces.map(({ id, name }) => ({ id, name })),
  };
}

/** AC 29: a proposal matches on all six fields, a question on its field, nothing on nothing. */
export function matches(expected: Expected, got: AssistantOutcome): boolean {
  if (expected.type === 'proposal') {
    if (got.type !== 'proposal' || got.proposal.kind !== 'book') {
      return false;
    }
    const want = expected.proposal;
    const have = got.proposal;
    return (
      want.patientName === have.patientName &&
      want.patientPhone === have.patientPhone &&
      want.workplaceId === have.workplaceId &&
      want.localDate === have.localDate &&
      want.localStart === have.localStart &&
      want.durationMinutes === have.durationMinutes
    );
  }
  if (expected.type === 'change') {
    if (got.type !== 'proposal' || got.proposal.kind !== expected.proposal.kind) {
      return false;
    }
    return isDeepStrictEqual(got.proposal, expected.proposal);
  }
  if (expected.type === 'question') {
    return got.type === 'question' && got.field === expected.field;
  }
  if (expected.type === 'no-proposal') {
    return got.type !== 'proposal';
  }
  return got.type === 'nothing';
}

/**
 * One case, turn by turn, through the endpoint's own turn code with no database. Each turn sends
 * the transcript the last one answered; the case stops at the first turn that does not match.
 */
export async function runCase(
  evalCase: EvalCase,
  provider: AssistantProvider,
): Promise<CaseResult> {
  const context = contextOf(evalCase);
  const agenda = fixedAgenda(evalCase.appointments ?? [], context.today);
  const result: CaseResult = {
    id: evalCase.id,
    pass: true,
    got: [],
    dateRuleBroken: false,
    turns: 0,
    inputTokens: 0,
    outputTokens: 0,
  };
  let transcript: TranscriptEntry[] = [];
  for (const turn of evalCase.turns) {
    const last = transcript.at(-1);
    if (
      'choice' in turn.message &&
      !(last && 'question' in last && last.question.choices.includes(turn.message.choice))
    ) {
      result.got.push(`choice ${turn.message.choice} was not offered`);
      result.pass = false;
      break;
    }
    result.turns += 1;
    let outcome: AssistantOutcome;
    try {
      const answer = await runTurn({
        context,
        agenda,
        transcript,
        message: turn.message,
        provider,
      });
      result.inputTokens += answer.inputTokens;
      result.outputTokens += answer.outputTokens;
      outcome = answer.outcome;
    } catch (error) {
      if (!(error instanceof TurnFailure)) {
        throw error;
      }
      result.inputTokens += error.usage.inputTokens;
      result.outputTokens += error.usage.outputTokens;
      result.got.push(`turn failed: ${error.reason}`);
      result.pass = false;
      break;
    }
    result.got.push(outcome);
    if (
      turn.expect.type === 'question' &&
      turn.expect.field === 'localDate' &&
      outcome.type === 'proposal'
    ) {
      result.dateRuleBroken = true;
    }
    if (!matches(turn.expect, outcome)) {
      result.pass = false;
      break;
    }
    transcript = nextTranscript(transcript, turn.message, outcome);
  }
  return result;
}

function describe(got: AssistantOutcome | string): string {
  return typeof got === 'string' ? got : JSON.stringify(got);
}

/** Runs every case in order and prints a line per case, then the rate, turns and tokens. */
export async function runEval(
  cases: readonly EvalCase[],
  provider: AssistantProvider,
  write: (line: string) => void,
): Promise<EvalReport> {
  const report: EvalReport = { results: [], turns: 0, inputTokens: 0, outputTokens: 0 };
  for (const evalCase of cases) {
    const result = await runCase(evalCase, provider);
    report.results.push(result);
    report.turns += result.turns;
    report.inputTokens += result.inputTokens;
    report.outputTokens += result.outputTokens;
    write(`${result.id} ${result.pass ? 'pass' : 'fail'} ${result.got.map(describe).join(' | ')}`);
  }
  const passed = report.results.filter((result) => result.pass).length;
  write(`pass rate: ${rate(passed, report.results.length)}`);
  write(`turns: ${String(report.turns)}`);
  write(`tokens: ${String(report.inputTokens)} input, ${String(report.outputTokens)} output`);
  return report;
}

function rate(passed: number, total: number): string {
  const percent = total === 0 ? 0 : (passed / total) * 100;
  return `${String(passed)}/${String(total)} (${percent.toFixed(1)}%)`;
}

/** AC 30: at least 90% of cases pass, and no turn expecting a date question got a proposal. */
export function verdict(report: EvalReport): Verdict {
  const failing = report.results.filter((result) => !result.pass).map((result) => result.id);
  const passed = report.results.length - failing.length;
  const broken = report.results
    .filter((result) => result.dateRuleBroken)
    .map((result) => result.id);
  const reasons: string[] = [];
  if (!meetsBar(passed, report.results.length)) {
    reasons.push(
      `below 90%: ${rate(passed, report.results.length)}, failing ${failing.join(', ')}`,
    );
  }
  if (broken.length > 0) {
    reasons.push(`a date question got a proposal: ${broken.join(', ')}`);
  }
  return { ok: reasons.length === 0, reasons };
}

/** The job summary (AC 32): the pass rate, the failing cases and the tokens used. */
export function summary(report: EvalReport, result: Verdict): string {
  const failing = report.results.filter((each) => !each.pass).map((each) => `\`${each.id}\``);
  const passed = report.results.length - failing.length;
  return [
    '## Assistant eval',
    '',
    `**${result.ok ? 'Bar met' : 'Bar not met'}**`,
    '',
    `- Pass rate: ${rate(passed, report.results.length)}`,
    `- Failing cases: ${failing.length === 0 ? 'none' : failing.join(', ')}`,
    `- Turns: ${String(report.turns)}`,
    `- Tokens: ${String(report.inputTokens)} input, ${String(report.outputTokens)} output`,
    ...result.reasons.map((reason) => `- ${reason}`),
    '',
  ].join('\n');
}

export interface EvalEnv {
  ANTHROPIC_API_KEY?: string | undefined;
  GITHUB_STEP_SUMMARY?: string | undefined;
}

export interface EvalOptions {
  cases?: readonly EvalCase[];
  fetch?: typeof fetch;
  write?: (line: string) => void;
  writeError?: (line: string) => void;
}

/**
 * `pnpm eval:assistant` (AC 28-32): the set against Anthropic's API with the key, the verdict,
 * and the job summary when CI sets one. Returns the exit code.
 */
export async function evalMain(env: EvalEnv, options: EvalOptions = {}): Promise<number> {
  const write = options.write ?? ((line: string) => process.stdout.write(`${line}\n`));
  const writeError = options.writeError ?? ((line: string) => process.stderr.write(`${line}\n`));
  const key = env.ANTHROPIC_API_KEY?.trim();
  if (!key) {
    writeError('ANTHROPIC_API_KEY is not set: the eval calls Anthropic with the staging key.');
    return 1;
  }
  const provider = new ClaudeProvider(key, options.fetch);
  const report = await runEval(options.cases ?? everyEvalCase, provider, write);
  const result = verdict(report);
  if (result.ok) {
    write('bar met');
  } else {
    for (const reason of result.reasons) {
      write(`bar not met: ${reason}`);
    }
  }
  if (env.GITHUB_STEP_SUMMARY) {
    appendFileSync(env.GITHUB_STEP_SUMMARY, summary(report, result));
  }
  return result.ok ? 0 : 1;
}
