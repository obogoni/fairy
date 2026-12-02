/** A failed API call; `status` lets the app react to 401 (signed out) and 404, `type` to a 409. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly type?: string,
  ) {
    super(`API answered ${String(status)}`);
  }
}

/** The problem `type` of a failed response, when it carries one. */
async function problemType(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { type?: unknown };
    return typeof body.type === 'string' ? body.type : undefined;
  } catch {
    return undefined;
  }
}

/** One API call; a body is sent as JSON, the only type mutations accept. */
export async function call(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const response = await fetch(path, {
    method,
    headers:
      body === undefined
        ? { Accept: 'application/json' }
        : { Accept: 'application/json', 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    throw new ApiError(response.status, await problemType(response));
  }
  return response;
}
