import { UpstreamError } from '../lib/errors.js';
import type { EndpointName } from './endpoints.js';

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

export interface BesoccerClientOptions {
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

export interface BesoccerClient {
  call(req: EndpointName, params?: QueryParams): Promise<unknown>;
  /** Replaces every occurrence of the API key in a string. */
  redact(text: string): string;
}

/**
 * Low-level caller for `api.php?req=...`. It adds the key, forces JSON output,
 * applies a timeout and turns every failure into an `UpstreamError` whose
 * message is safe to show (the key is never included).
 */
export function createBesoccerClient(options: BesoccerClientOptions): BesoccerClient {
  const { apiKey, baseUrl, timeoutMs } = options;
  const fetchImpl = options.fetchImpl ?? fetch;
  const secrets = [apiKey, encodeURIComponent(apiKey)].filter((s) => s.length > 0);

  const redact = (text: string): string =>
    secrets.reduce((acc, secret) => acc.split(secret).join('[REDACTED]'), text);

  async function call(req: EndpointName, params: QueryParams = {}): Promise<unknown> {
    const url = new URL(baseUrl);
    url.searchParams.set('key', apiKey);
    url.searchParams.set('format', 'json');
    url.searchParams.set('req', req);
    for (const [name, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(name, String(value));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    let body: string;
    try {
      response = await fetchImpl(url, {
        signal: controller.signal,
        headers: { accept: 'application/json' },
      });
      body = await response.text();
    } catch (err) {
      if (controller.signal.aborted) {
        throw new UpstreamError('UPSTREAM_TIMEOUT', `The BeSoccer API did not answer within ${timeoutMs} ms.`);
      }
      const reason = err instanceof Error ? redact(err.message) : 'network error';
      throw new UpstreamError('UPSTREAM_ERROR', `Could not reach the BeSoccer API (${reason}).`);
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 401 || response.status === 403) {
      throw new UpstreamError(
        'UPSTREAM_UNAUTHORIZED',
        'The BeSoccer API rejected the request: the API key is invalid or this data is not included in your plan.',
        response.status,
      );
    }
    if (response.status === 429) {
      throw new UpstreamError('UPSTREAM_RATE_LIMITED', 'The BeSoccer API rate limit was reached. Try again shortly.', 429);
    }
    if (!response.ok) {
      throw new UpstreamError('UPSTREAM_ERROR', `The BeSoccer API responded with HTTP ${response.status}.`, response.status);
    }

    let json: unknown;
    try {
      json = body.trim() === '' ? null : JSON.parse(body);
    } catch {
      throw new UpstreamError('UPSTREAM_ERROR', 'The BeSoccer API returned a response that is not valid JSON.');
    }

    const upstreamError = readErrorField(json);
    if (upstreamError) {
      const unauthorized = /unauthori[sz]ed|api key|forbidden|not allowed|permission/i.test(upstreamError);
      throw new UpstreamError(
        unauthorized ? 'UPSTREAM_UNAUTHORIZED' : 'UPSTREAM_ERROR',
        `The BeSoccer API returned an error: ${redact(upstreamError)}`,
      );
    }
    return json;
  }

  return { call, redact };
}

/** Detects the `{ "error": "...", "message": "..." }` shape the API uses for failures. */
function readErrorField(json: unknown): string | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const record = json as Record<string, unknown>;
  const { error, message } = record;
  if (typeof error === 'string' && error.trim() !== '') {
    return typeof message === 'string' && message.trim() !== '' ? `${error}: ${message}` : error;
  }
  if (error === true) return typeof message === 'string' ? message : 'unknown error';
  return null;
}
