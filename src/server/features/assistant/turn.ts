import type Anthropic from '@anthropic-ai/sdk';
import {
  type AssistantMessage,
  type AssistantOutcome,
  TRANSCRIPT_MAX,
  type TranscriptEntry,
} from '../../../shared/assistant.js';
import type { AssistantProvider, ProviderReply } from './claude.provider.js';
import { foundLines, type Found, type TurnAgenda } from './agenda.js';
import {
  appointmentQuestion,
  checkCancel,
  checkMove,
  checkOutcome,
  type RawOutcome,
  type TurnContext,
} from './outcome.js';
import { namesPlace, namesTodaysWeekdayAlone } from './dentist-words.js';
import {
  buildRequest,
  FIND_TOOL,
  OUTCOME_TOOL,
  parseFindInput,
  parseOutcomeInput,
} from './prompt.js';

/** The whole turn, retries and the corrective call included (default 4). */
export const TURN_BUDGET_MS = 30_000;

/** The most searches a turn runs; then the model may only answer (MC-16). */
export const MAX_SEARCHES = 3;

export interface TurnUsage {
  providerCalls: number;
  searches: number;
  inputTokens: number;
  outputTokens: number;
}

export interface TurnResult extends TurnUsage {
  outcome: AssistantOutcome;
}

/** The turn could not get an outcome: a provider error, a refusal, no parse, or the budget. */
export class TurnFailure extends Error {
  override readonly name = 'TurnFailure';

  constructor(
    readonly reason: 'provider_error' | 'refusal' | 'unparsed' | 'timeout',
    readonly usage: TurnUsage,
  ) {
    super(reason);
  }
}

/** An agenda with no appointments: a turn that only books needs none. */
export const NO_AGENDA: TurnAgenda = {
  find: () => Promise.resolve([]),
  get: () => Promise.resolve(undefined),
};

export interface RunTurnInput {
  context: TurnContext;
  agenda?: TurnAgenda;
  transcript: TranscriptEntry[];
  message: AssistantMessage;
  provider: AssistantProvider;
  budgetMs?: number;
}

function outcomeOf(reply: ProviderReply): {
  raw: RawOutcome | undefined;
  toolUse: Anthropic.ToolUseBlock | undefined;
} {
  const toolUse = reply.content.find(
    (block): block is Anthropic.ToolUseBlock =>
      block.type === 'tool_use' && block.name === OUTCOME_TOOL,
  );
  return { raw: toolUse === undefined ? undefined : parseOutcomeInput(toolUse.input), toolUse };
}

function findCallOf(reply: ProviderReply): Anthropic.ToolUseBlock | undefined {
  return reply.content.find(
    (block): block is Anthropic.ToolUseBlock =>
      block.type === 'tool_use' && block.name === FIND_TOOL,
  );
}

/**
 * The request again with the search and its answer appended; after the last search allowed, the
 * model may only call the outcome tool.
 */
function withSearch(
  params: Anthropic.MessageCreateParamsNonStreaming,
  reply: ProviderReply,
  call: Anthropic.ToolUseBlock,
  answer: { content: string; error: boolean },
  last: boolean,
): Anthropic.MessageCreateParamsNonStreaming {
  return {
    ...params,
    ...(last ? { tool_choice: { type: 'tool' as const, name: OUTCOME_TOOL } } : {}),
    messages: [
      ...params.messages,
      { role: 'assistant', content: reply.content },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: call.id,
            content: answer.content,
            ...(answer.error ? { is_error: true } : {}),
          },
        ],
      },
    ],
  };
}

/** The request again, with the answer that did not parse and what was wrong with it. */
function corrective(
  params: Anthropic.MessageCreateParamsNonStreaming,
  reply: ProviderReply,
  toolUse: Anthropic.ToolUseBlock | undefined,
): Anthropic.MessageCreateParamsNonStreaming {
  const error = `That outcome does not match the "${OUTCOME_TOOL}" tool's schema. Call it again with a valid input.`;
  return {
    ...params,
    messages: [
      ...params.messages,
      { role: 'assistant', content: reply.content },
      {
        role: 'user',
        content:
          toolUse === undefined
            ? error
            : [{ type: 'tool_result', tool_use_id: toolUse.id, content: error, is_error: true }],
      },
    ],
  };
}

/**
 * A proposal read against the dentist's own words in this conversation, whatever the model
 * labelled. A date tapped from a question was chosen, not named by its weekday, so it is not asked
 * again. Today's weekday named alone is asked (AD-028). With two or more places, a place the
 * dentist neither named nor chose is asked. A screenshot's words count, as the model transcribed
 * them (AD-043).
 */
function fromTheirWords(
  raw: RawOutcome,
  transcript: TranscriptEntry[],
  message: AssistantMessage,
  context: TurnContext,
): RawOutcome {
  if (raw.type !== 'proposal' || raw.kind === 'cancel') {
    return raw;
  }
  const entries = [...transcript, { role: 'dentist' as const, ...message }];
  const texts = entries.flatMap((entry) =>
    'text' in entry && entry.text !== undefined ? [entry.text] : [],
  );
  // A screenshot's words reach the checks through the model's transcription of it (AD-043).
  if (raw.screenshotText != null && entries.some((entry) => 'image' in entry)) {
    texts.push(raw.screenshotText);
  }
  const choices = entries.flatMap((entry) => ('choice' in entry ? [entry.choice] : []));
  let read: RawOutcome = raw;
  if (raw.localDate != null && choices.includes(raw.localDate)) {
    read = { ...read, dateFrom: 'date' };
  } else if (namesTodaysWeekdayAlone(texts, context.today)) {
    read = { ...read, dateFrom: 'weekday' };
  }
  // A move keeps its stored place unless the dentist named or chose another (MC-06).
  const place = context.workplaces.find((each) => each.id === raw.workplaceId);
  if (
    context.workplaces.length > 1 &&
    place !== undefined &&
    !choices.includes(place.id) &&
    namesPlace(texts, place.name) === false
  ) {
    read = { ...read, workplaceId: null };
  }
  return read;
}

/**
 * The appointments the dentist chose on a question about `appointmentId`, in the transcript or
 * in this message. The request schema already holds each choice to the question before it.
 */
function chosenAppointments(transcript: TranscriptEntry[], message: AssistantMessage): string[] {
  const entries: TranscriptEntry[] = [...transcript, { role: 'dentist', ...message }];
  return entries.flatMap((entry, index) => {
    const before = entries[index - 1];
    return 'choice' in entry &&
      before !== undefined &&
      'question' in before &&
      before.question.field === 'appointmentId'
      ? [entry.choice]
      : [];
  });
}

/**
 * Whether a move or cancel may name `id` (MC-41): the single match of the turn's last search, or
 * an appointment the dentist chose. Any other id was the model's guess.
 */
function mayPropose(id: string, lastFound: Found[] | undefined, chosen: string[]): boolean {
  return (lastFound?.length === 1 && lastFound[0]?.id === id) || chosen.includes(id);
}

/**
 * A question adds the dentist's message and itself to the transcript. Past `TRANSCRIPT_MAX` the
 * reply to it would be refused, so the turn answers nothing and the client starts over (AD-030).
 */
function withinLimit(transcript: TranscriptEntry[], outcome: AssistantOutcome): AssistantOutcome {
  return outcome.type === 'question' && transcript.length + 2 > TRANSCRIPT_MAX
    ? { type: 'nothing' }
    : outcome;
}

/**
 * One turn: the request built from the transcript and the agenda facts, then provider calls in a
 * loop: up to `MAX_SEARCHES` searches through `agenda`, the outcome, and one corrective call when
 * it does not parse; then Fairy's checks (D5), a move or cancel read again through `agenda`. The
 * endpoint backs `agenda` with Postgres, one short transaction per read (D4); the eval with fixed
 * rows. Writes nothing.
 */
export async function runTurn({
  context,
  agenda = NO_AGENDA,
  transcript,
  message,
  provider,
  budgetMs = TURN_BUDGET_MS,
}: RunTurnInput): Promise<TurnResult> {
  const usage: TurnUsage = { providerCalls: 0, searches: 0, inputTokens: 0, outputTokens: 0 };
  const started = Date.now();
  const controller = new AbortController();
  let expire: () => void = () => undefined;
  const expired = new Promise<never>((_, reject) => {
    expire = () => {
      reject(new TurnFailure('timeout', usage));
    };
  });
  // Handled where a call races it; this keeps an expiry between calls from going unhandled.
  expired.catch(() => undefined);
  const timer = setTimeout(() => {
    expire();
    controller.abort();
  }, budgetMs);
  const spent = () => controller.signal.aborted || Date.now() - started >= budgetMs;

  async function call(params: Anthropic.MessageCreateParamsNonStreaming): Promise<ProviderReply> {
    usage.providerCalls += 1;
    const pending = provider.create(params, {
      signal: controller.signal,
      timeout: Math.max(1, budgetMs - (Date.now() - started)),
    });
    let reply: ProviderReply;
    try {
      // A provider that ignores the signal still cannot hold the turn past its budget.
      reply = await Promise.race([pending, expired]);
    } catch (error) {
      if (error instanceof TurnFailure) {
        throw error;
      }
      // A provider that stops on the abort, or on its own timeout at the budget's end, timed out.
      throw new TurnFailure(spent() ? 'timeout' : 'provider_error', usage);
    }
    usage.inputTokens += reply.usage.input_tokens;
    usage.outputTokens += reply.usage.output_tokens;
    if (reply.stop_reason === 'refusal') {
      throw new TurnFailure('refusal', usage);
    }
    return reply;
  }

  try {
    let params = buildRequest(context, transcript, message);
    let raw: RawOutcome | undefined;
    let lastFound: Found[] | undefined;
    let corrected = false;
    while (raw === undefined) {
      const reply = await call(params);
      const search = findCallOf(reply);
      if (search !== undefined && usage.searches < MAX_SEARCHES) {
        usage.searches += 1;
        const query = parseFindInput(search.input, context);
        const found = query === undefined ? undefined : await agenda.find(query);
        if (found !== undefined) {
          lastFound = found;
        }
        params = withSearch(
          params,
          reply,
          search,
          found === undefined
            ? { content: 'A name is required.', error: true }
            : { content: foundLines(found, context.workplaces), error: false },
          usage.searches >= MAX_SEARCHES,
        );
        continue;
      }
      const answer = outcomeOf(reply);
      if (answer.raw !== undefined) {
        raw = answer.raw;
      } else if (corrected) {
        throw new TurnFailure('unparsed', usage);
      } else {
        corrected = true;
        params = corrective(params, reply, answer.toolUse ?? search);
      }
    }
    const read = fromTheirWords(raw, transcript, message, context);
    let outcome: AssistantOutcome;
    if (read.type === 'proposal' && (read.kind === 'move' || read.kind === 'cancel')) {
      const id = read.appointmentId ?? '';
      if (mayPropose(id, lastFound, chosenAppointments(transcript, message))) {
        const stored = await agenda.get(id);
        outcome = read.kind === 'move' ? checkMove(read, context, stored) : checkCancel(stored);
      } else {
        outcome = appointmentQuestion(lastFound);
      }
    } else if (read.type === 'question' && read.field === 'appointmentId') {
      outcome = appointmentQuestion(lastFound);
    } else {
      outcome = checkOutcome(read, context);
    }
    return { ...usage, outcome: withinLimit(transcript, outcome) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The transcript the answer carries: the one sent, the dentist's message, and the question when
 * the turn asked one. After a proposal or nothing the client starts a new conversation.
 */
export function nextTranscript(
  transcript: TranscriptEntry[],
  message: AssistantMessage,
  outcome: AssistantOutcome,
): TranscriptEntry[] {
  const next: TranscriptEntry[] = [...transcript, { role: 'dentist', ...message }];
  if (outcome.type === 'question') {
    next.push({ role: 'assistant', question: { field: outcome.field, choices: outcome.choices } });
  }
  return next;
}
