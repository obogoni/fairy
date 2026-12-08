import type Anthropic from '@anthropic-ai/sdk';
import {
  type AssistantMessage,
  type AssistantOutcome,
  TRANSCRIPT_MAX,
  type TranscriptEntry,
} from '../../../shared/assistant.js';
import type { AssistantProvider, ProviderReply } from './claude.provider.js';
import { checkOutcome, type RawOutcome, type TurnContext } from './outcome.js';
import { namesPlace, namesTodaysWeekdayAlone } from './dentist-words.js';
import { buildRequest, OUTCOME_TOOL, parseOutcomeInput } from './prompt.js';

/** The whole turn, retries and the corrective call included (default 4). */
export const TURN_BUDGET_MS = 30_000;

export interface TurnUsage {
  providerCalls: number;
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

export interface RunTurnInput {
  context: TurnContext;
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
 * dentist neither named nor chose is asked.
 */
function fromTheirWords(
  raw: RawOutcome,
  transcript: TranscriptEntry[],
  message: AssistantMessage,
  context: TurnContext,
): RawOutcome {
  if (raw.type !== 'proposal') {
    return raw;
  }
  const entries = [...transcript, { role: 'dentist' as const, ...message }];
  const texts = entries.flatMap((entry) => ('text' in entry ? [entry.text] : []));
  const choices = entries.flatMap((entry) => ('choice' in entry ? [entry.choice] : []));
  let read: RawOutcome = raw;
  if (raw.localDate != null && choices.includes(raw.localDate)) {
    read = { ...read, dateFrom: 'date' };
  } else if (namesTodaysWeekdayAlone(texts, context.today)) {
    read = { ...read, dateFrom: 'weekday' };
  }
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
 * A question adds the dentist's message and itself to the transcript. Past `TRANSCRIPT_MAX` the
 * reply to it would be refused, so the turn answers nothing and the client starts over (AD-030).
 */
function withinLimit(transcript: TranscriptEntry[], outcome: AssistantOutcome): AssistantOutcome {
  return outcome.type === 'question' && transcript.length + 2 > TRANSCRIPT_MAX
    ? { type: 'nothing' }
    : outcome;
}

/**
 * One turn: the request built from the transcript and the agenda facts, one provider call, one
 * corrective call when the outcome does not parse, then Fairy's checks (D5). The endpoint and
 * the eval both run this. Reads and writes no database.
 */
export async function runTurn({
  context,
  transcript,
  message,
  provider,
  budgetMs = TURN_BUDGET_MS,
}: RunTurnInput): Promise<TurnResult> {
  const usage: TurnUsage = { providerCalls: 0, inputTokens: 0, outputTokens: 0 };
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
    const params = buildRequest(context, transcript, message);
    const first = await call(params);
    const answer = outcomeOf(first);
    const raw = answer.raw ?? outcomeOf(await call(corrective(params, first, answer.toolUse))).raw;
    if (raw === undefined) {
      throw new TurnFailure('unparsed', usage);
    }
    const outcome = checkOutcome(fromTheirWords(raw, transcript, message, context), context);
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
