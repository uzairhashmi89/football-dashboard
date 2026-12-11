import type { ApiErrorCode } from '@fd/shared';

/** An error that maps directly onto an HTTP response of the proxy. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export type UpstreamErrorCode = Extract<
  ApiErrorCode,
  'UPSTREAM_UNAUTHORIZED' | 'UPSTREAM_TIMEOUT' | 'UPSTREAM_RATE_LIMITED' | 'UPSTREAM_ERROR'
>;

const STATUS_BY_CODE: Record<UpstreamErrorCode, number> = {
  UPSTREAM_UNAUTHORIZED: 502,
  UPSTREAM_TIMEOUT: 504,
  UPSTREAM_RATE_LIMITED: 503,
  UPSTREAM_ERROR: 502,
};

/** A failure talking to the BeSoccer API. Messages never contain the API key. */
export class UpstreamError extends HttpError {
  constructor(
    code: UpstreamErrorCode,
    message: string,
    public readonly upstreamStatus?: number,
  ) {
    super(STATUS_BY_CODE[code], code, message);
    this.name = 'UpstreamError';
  }
}

export const notFound = (what: string) => new HttpError(404, 'NOT_FOUND', `${what} was not found.`);
