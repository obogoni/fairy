import Anthropic from '@anthropic-ai/sdk';

/**
 * The model, a constant so changing it is a pull request that runs the eval (door 1, D7). The
 * cheapest current model eligible for zero retention.
 */
export const ASSISTANT_MODEL = 'claude-haiku-5-5';

/** Where the assistant sends requests: Anthropic's API, never a URL from the environment. */
const ANTHROPIC_API = 'https://api.anthropic.com';

/** The parts of the provider's answer a turn reads. */
export type ProviderReply = Pick<Anthropic.Message, 'content' | 'stop_reason'> & {
  usage: Pick<Anthropic.Usage, 'input_tokens' | 'output_tokens'>;
};

/** One call to the model: the Messages API, or a fake in tests (D3, D4). */
export interface AssistantProvider {
  create(
    params: Anthropic.MessageCreateParamsNonStreaming,
    options: { signal: AbortSignal; timeout: number },
  ): Promise<ProviderReply>;
}

/** The injection token; `null` when no key is configured, so every turn is unavailable. */
export const ASSISTANT_PROVIDER = Symbol('ASSISTANT_PROVIDER');

/**
 * Anthropic's Claude API through its SDK: `messages.create` only, with no thread, Files API,
 * batch or Managed Agents (door 1). The SDK's own retries run inside the turn's budget.
 */
export class ClaudeProvider implements AssistantProvider {
  private readonly client: Anthropic;

  constructor(apiKey: string, fetchImpl?: typeof fetch) {
    this.client = new Anthropic({
      apiKey,
      authToken: null,
      baseURL: ANTHROPIC_API,
      maxRetries: 2,
      ...(fetchImpl === undefined ? {} : { fetch: fetchImpl }),
    });
  }

  create(
    params: Anthropic.MessageCreateParamsNonStreaming,
    options: { signal: AbortSignal; timeout: number },
  ): Promise<ProviderReply> {
    return this.client.messages.create(params, options);
  }
}
