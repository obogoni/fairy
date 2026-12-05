import { afterEach, expect, it, vi } from 'vitest';
import { ApiError, callWithin } from './api.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The settled value of `answer` so far: 'pending' until it settles. */
function watch(answer: Promise<unknown>): () => unknown {
  let settled: unknown = 'pending';
  void answer.then(
    (value) => {
      settled = value;
    },
    (error: unknown) => {
      settled = error;
    },
  );
  return () => settled;
}

function expectAbort(error: unknown): void {
  expect(error).toBeInstanceOf(DOMException);
  expect(error).not.toBeInstanceOf(ApiError);
  expect((error as DOMException).name).toBe('AbortError');
}

/** A rejection the browser's fetch gives when its signal aborts. */
function onAbort(signal: AbortSignal | null | undefined, reject: (error: unknown) => void): void {
  signal?.addEventListener('abort', () => {
    reject(new DOMException('The operation was aborted.', 'AbortError'));
  });
}

it('a call with a timeout rejects with the abort when no answer comes', async () => {
  vi.useFakeTimers();
  // A fetch that never answers and rejects only when its signal aborts, as the browser's does.
  vi.stubGlobal(
    'fetch',
    (_path: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        onAbort(init.signal, reject);
      }),
  );
  const answer = callWithin(15_000, '/appointments', 'POST', { name: 'x' });
  const settled = watch(answer);

  await vi.advanceTimersByTimeAsync(14_999);
  expect(settled()).toBe('pending');

  await vi.advanceTimersByTimeAsync(1);
  expectAbort(settled());
});

it('a call whose body stalls after the headers rejects with the abort at the timeout', async () => {
  vi.useFakeTimers();
  // Headers arrive at once; the body never ends, and its read fails when the signal aborts.
  vi.stubGlobal('fetch', (_path: string, init: RequestInit) =>
    Promise.resolve({
      ok: true,
      status: 201,
      json: () =>
        new Promise((_resolve, reject) => {
          onAbort(init.signal, reject);
        }),
    }),
  );
  const answer = callWithin(15_000, '/appointments', 'POST', { name: 'x' });
  const settled = watch(answer);

  await vi.advanceTimersByTimeAsync(14_999);
  expect(settled()).toBe('pending');

  await vi.advanceTimersByTimeAsync(1);
  expectAbort(settled());
});
