import { describe, expect, it } from 'vitest';
import { ClaudeProvider } from './claude.provider.js';
import { buildRequest } from './prompt.js';

/** A Messages API answer, as Anthropic's API sends it. */
const apiAnswer = {
  id: 'msg_test',
  type: 'message',
  role: 'assistant',
  model: 'claude-haiku-5-5',
  content: [{ type: 'tool_use', id: 'toolu_1', name: 'outcome', input: { type: 'nothing' } }],
  stop_reason: 'tool_use',
  stop_sequence: null,
  usage: { input_tokens: 812, output_tokens: 17 },
};

describe('ClaudeProvider', () => {
  it('ClaudeProvider posts to /v1/messages with claude-haiku-5-5 and no thread', async () => {
    const sent: {
      url: string;
      method: string;
      body: Record<string, unknown>;
      key: string | null;
    }[] = [];
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      sent.push({
        url: request.url,
        method: request.method,
        body: (await request.json()) as Record<string, unknown>,
        // The SDK sends the key as `x-api-key` or as a bearer token, depending on its version.
        key: request.headers.get('x-api-key') ?? request.headers.get('authorization'),
      });
      return new Response(JSON.stringify(apiAnswer), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    const provider = new ClaudeProvider('sk-ant-test-key', fetchImpl);
    const params = buildRequest(
      {
        today: '2026-12-10',
        timeZone: 'America/Sao_Paulo',
        defaultDurationMinutes: 45,
        workplaces: [],
      },
      [],
      { text: 'obrigado!' },
    );
    const reply = await provider.create(params, {
      signal: new AbortController().signal,
      timeout: 30_000,
    });

    expect(reply.usage).toMatchObject({ input_tokens: 812, output_tokens: 17 });
    expect(sent).toHaveLength(1);
    const [only] = sent;
    expect(only?.method).toBe('POST');
    expect(only?.url).toBe('https://api.anthropic.com/v1/messages');
    expect(only?.key).toContain('sk-ant-test-key');
    expect(only?.body.model).toBe('claude-haiku-5-5');
    expect(only?.body).not.toHaveProperty('thread');
    expect(only?.body).not.toHaveProperty('container');
    expect(only?.body).not.toHaveProperty('mcp_servers');
  });
});
