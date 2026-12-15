import type Anthropic from '@anthropic-ai/sdk';
import type { AssistantProvider, ProviderReply } from '../features/assistant/claude.provider.js';
import { FIND_TOOL, OUTCOME_TOOL } from '../features/assistant/prompt.js';

/** A provider reply that calls the outcome tool with `input`. Tests only. */
export function toolReply(input: unknown, tokens = { input: 100, output: 20 }): ProviderReply {
  return {
    stop_reason: 'tool_use',
    content: [
      { type: 'tool_use', id: 'toolu_test', name: OUTCOME_TOOL, input } as Anthropic.ToolUseBlock,
    ],
    usage: { input_tokens: tokens.input, output_tokens: tokens.output },
  };
}

/** A provider reply that calls the search tool with `input`. Tests only. */
export function findReply(input: unknown, tokens = { input: 100, output: 20 }): ProviderReply {
  return {
    stop_reason: 'tool_use',
    content: [
      { type: 'tool_use', id: 'toolu_find', name: FIND_TOOL, input } as Anthropic.ToolUseBlock,
    ],
    usage: { input_tokens: tokens.input, output_tokens: tokens.output },
  };
}

export type Answer =
  | ProviderReply
  | Error
  | 'hang'
  | ((params: Anthropic.MessageCreateParamsNonStreaming) => ProviderReply);

/**
 * A provider standing in for Anthropic's API in tests: answers in order (the last one repeats),
 * and records every request it was sent. `hang` waits until the turn aborts it.
 */
export class FakeProvider implements AssistantProvider {
  readonly requests: Anthropic.MessageCreateParamsNonStreaming[] = [];
  private answers: Answer[];

  constructor(...answers: Answer[]) {
    this.answers = answers;
  }

  /** Replaces the answers to come and keeps the requests recorded so far. */
  answer(...answers: Answer[]): void {
    this.answers = answers;
  }

  create(
    params: Anthropic.MessageCreateParamsNonStreaming,
    options: { signal: AbortSignal },
  ): Promise<ProviderReply> {
    this.requests.push(params);
    const next = this.answers.length > 1 ? this.answers.shift() : this.answers[0];
    if (next === undefined) {
      return Promise.reject(new Error('FakeProvider has no answer'));
    }
    if (next === 'hang') {
      return new Promise((_, reject) => {
        options.signal.addEventListener('abort', () => {
          reject(new Error('aborted'));
        });
      });
    }
    if (next instanceof Error) {
      return Promise.reject(next);
    }
    return Promise.resolve(typeof next === 'function' ? next(params) : next);
  }
}
