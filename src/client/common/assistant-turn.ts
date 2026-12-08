import type { AssistantTurnRequest } from '../../shared/assistant.js';
import { type TurnResult, turnResult } from './assistant-rules.js';

/** The server ends a turn within 30 s (#41); 5 s more covers the network (plan, Assumptions). */
export const TURN_TIMEOUT_MS = 35_000;

/**
 * One turn. The whole answer, body included, must arrive within 35 s. `abandon` aborts it; the
 * caller ignores what an abandoned turn returns.
 */
export async function sendTurn(
  body: AssistantTurnRequest,
  abandon: AbortSignal,
): Promise<TurnResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort('timeout');
  }, TURN_TIMEOUT_MS);
  const stop = () => {
    controller.abort();
  };
  abandon.addEventListener('abort', stop);
  try {
    const response = await fetch('/assistant/turns', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let json: unknown;
    try {
      json = await response.json();
    } catch (error) {
      if (controller.signal.aborted) {
        throw error;
      }
      json = undefined;
    }
    return turnResult({ status: response.status, body: json });
  } catch {
    return turnResult(controller.signal.reason === 'timeout' ? 'timeout' : 'failed');
  } finally {
    clearTimeout(timer);
    abandon.removeEventListener('abort', stop);
  }
}
