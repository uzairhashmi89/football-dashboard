import type { BesoccerClient, QueryParams } from './client.js';
import { TtlCache, type CacheStatus } from './cache.js';
import { ENDPOINTS, type EndpointName } from './endpoints.js';

export interface FetchOptions {
  /** Override the documented TTL (e.g. shorter for live data). */
  ttlSeconds?: number;
}

export interface Upstream {
  fetch(req: EndpointName, params?: QueryParams, options?: FetchOptions): Promise<{ value: unknown; status: CacheStatus }>;
}

/** Cache key: the endpoint plus its sorted, non-empty parameters (never the API key). */
export function cacheKey(req: EndpointName, params: QueryParams): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${String(v)}`);
  return `${req}?${parts.join('&')}`;
}

export function createUpstream(client: BesoccerClient, cache: TtlCache): Upstream {
  return {
    fetch(req, params = {}, options = {}) {
      const ttlSeconds = options.ttlSeconds ?? ENDPOINTS[req].ttlSeconds;
      return cache.getOrLoad(cacheKey(req, params), ttlSeconds * 1000, () => client.call(req, params));
    },
  };
}
