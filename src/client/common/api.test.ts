import { afterEach, expect, it, vi } from 'vitest';
import { ApiError, call } from './api.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('a call with a timeout rejects with the abort when no answer comes', async () => {
  vi.useFakeTimers();
  // A fetch that never answers and rejects only when its signal aborts, as the browser's does.
  vi.stubGlobal(
    'fetch',
    (_path: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      }),
  );
  let settled: unknown = 'pending';
  const answer = call('/appointments', 'POST', { name: 'x' }, 15_000).then(
    () => 'answered',
    (error: unknown) => error,
  );
  void answer.then((value) => {
    settled = value;
  });

  await vi.advanceTimersByTimeAsync(14_999);
  expect(settled).toBe('pending');

  await vi.advanceTimersByTimeAsync(1);
  const error = await answer;
  expect(error).toBeInstanceOf(DOMException);
  expect(error).not.toBeInstanceOf(ApiError);
  expect((error as DOMException).name).toBe('AbortError');
});
