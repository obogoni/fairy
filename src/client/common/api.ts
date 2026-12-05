/** A failed API call; `status` lets the app react to 401 (signed out) and 404, `type` to a 409. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly type?: string,
    /** The problem details as sent, for members beyond `type` (e.g. `collisions`). */
    readonly problem?: unknown,
  ) {
    super(`API answered ${String(status)}`);
  }
}

/** The problem details of a failed response, when it carries JSON. */
async function problemOf(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * One API call; a body is sent as JSON, the only type mutations accept. With `timeoutMs`, a call
 * with no answer by then is aborted. An aborted or failed connection rejects with the fetch error,
 * never an `ApiError`.
 */
export async function call(
  path: string,
  method = 'GET',
  body?: unknown,
  timeoutMs?: number,
): Promise<Response> {
  const controller = timeoutMs === undefined ? undefined : new AbortController();
  const timer =
    controller === undefined
      ? undefined
      : setTimeout(() => {
          controller.abort();
        }, timeoutMs);
  try {
    const response = await fetch(path, {
      method,
      headers:
        body === undefined
          ? { Accept: 'application/json' }
          : { Accept: 'application/json', 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(controller === undefined ? {} : { signal: controller.signal }),
    });
    if (!response.ok) {
      const problem = await problemOf(response);
      const type = (problem as { type?: unknown } | undefined)?.type;
      throw new ApiError(response.status, typeof type === 'string' ? type : undefined, problem);
    }
    return response;
  } finally {
    clearTimeout(timer);
  }
}

/** How long a read may go unanswered before it counts as failed. */
export const READ_TIMEOUT_MS = 15_000;

/** How long a save may go unanswered before it counts as not confirmed. */
export const SAVE_TIMEOUT_MS = 15_000;

/** One GET that fails when it gets no answer in 15 seconds, so a dead connection never looks free. */
export async function read(path: string): Promise<unknown> {
  return (await (await call(path, 'GET', undefined, READ_TIMEOUT_MS)).json()) as unknown;
}

/**
 * The agenda's refresh rule (framework.md): a read is repeated when its view opens and when the
 * page becomes visible again (TanStack Query's focus is the page's visibility), so the screen is
 * never older than the last attempt. It runs even when the browser says it is offline: a paused
 * read would leave older data on screen, where a failed one shows the failure.
 */
export const ALWAYS_FRESH = {
  refetchOnMount: 'always',
  refetchOnWindowFocus: 'always',
  networkMode: 'always',
} as const;
