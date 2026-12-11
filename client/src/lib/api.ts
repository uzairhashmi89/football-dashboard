import type { ApiErrorBody, ApiErrorCode } from '@fd/shared';

export type ClientErrorCode = ApiErrorCode | 'NETWORK';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ClientErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** The viewer's IANA time zone; sent with every request so the proxy can align days and times. */
export const userTimeZone: string = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
})();

export type Params = Record<string, string | number | boolean | undefined | null>;

/** GET a proxy route (`/api` + path). Never talks to BeSoccer directly. */
export async function apiGet<T>(path: string, params: Params = {}, signal?: AbortSignal): Promise<T> {
  const url = new URL(`/api${path}`, window.location.origin);
  url.searchParams.set('tz', userTimeZone);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(url, { signal, headers: { accept: 'application/json' } });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK', 'Could not reach the dashboard server. Check that it is running.');
  }

  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }

  if (!response.ok) {
    const error = (body as Partial<ApiErrorBody> | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'INTERNAL',
      error?.message ?? `The request failed with HTTP ${response.status}.`,
    );
  }
  return body as T;
}

/** Errors that will not fix themselves by retrying. */
export function isPermanentError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    ['BAD_REQUEST', 'NOT_FOUND', 'UPSTREAM_UNAUTHORIZED', 'RATE_LIMITED', 'UPSTREAM_RATE_LIMITED'].includes(error.code)
  );
}
