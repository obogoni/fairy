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
 * One API call; a body is sent as JSON, the only type mutations accept. `signal` aborts it, and
 * an aborted or failed connection rejects with the fetch error, never an `ApiError`.
 */
export async function call(
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  const response = await fetch(path, {
    method,
    headers:
      body === undefined
        ? { Accept: 'application/json' }
        : { Accept: 'application/json', 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...(signal === undefined ? {} : { signal }),
  });
  if (!response.ok) {
    const problem = await problemOf(response);
    const type = (problem as { type?: unknown } | undefined)?.type;
    throw new ApiError(response.status, typeof type === 'string' ? type : undefined, problem);
  }
  return response;
}
