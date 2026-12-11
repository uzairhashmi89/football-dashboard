import type { Request, Response } from 'express';
import { z } from 'zod';
import type { CacheStatus } from '../besoccer/cache.js';
import type { QueryParams } from '../besoccer/client.js';
import type { EndpointName } from '../besoccer/endpoints.js';
import type { FetchOptions, Upstream } from '../besoccer/upstream.js';
import { HttpError, UpstreamError } from '../lib/errors.js';
import { isValidTimeZone } from '../normalize/time.js';

export interface RouteDeps {
  upstream: Upstream;
  defaultTz: string;
  defaultLang: string;
  now?: () => Date;
}

/**
 * Time zone the API uses when a request has no `tz` parameter. The documented
 * `matchsday` example shows an English Championship match (19:45 UK) at 20:45,
 * i.e. Europe/Madrid.
 */
export const UPSTREAM_DEFAULT_TZ = 'Europe/Madrid';

function isRealDate(value: string): boolean {
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Validators for every parameter the proxy accepts. Nothing else is forwarded upstream. */
export const params = {
  id: z.string().regex(/^\d{1,12}$/, 'must be a numeric id'),
  year: z.string().regex(/^(19|20)\d{2}$/, 'must be a season year such as 2025'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD').refine(isRealDate, 'must be a real date'),
  group: z.string().regex(/^(\d{1,3}|all|playoff)$/, 'must be a group number, "all" or "playoff"'),
  round: z.coerce.number().int().min(1).max(200),
  competitions: z.string().regex(/^\d{1,12}(,\d{1,12}){0,49}$/, 'must be up to 50 comma-separated ids'),
  flag: z.enum(['1', 'true', '0', 'false']).transform((v) => v === '1' || v === 'true'),
  tz: z.string().refine(isValidTimeZone, 'must be an IANA time zone such as Europe/London'),
};

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.length ? `"${issue.path.join('.')}"` : 'request';
    throw new HttpError(400, 'BAD_REQUEST', `Invalid ${where}: ${issue?.message ?? 'bad value'}`);
  }
  return result.data;
}

/** Per-request helper: resolves tz/lang, calls the cached upstream and tracks cache status. */
export class RequestContext {
  private readonly statuses: CacheStatus[] = [];

  constructor(
    private readonly deps: RouteDeps,
    readonly tz: string,
    readonly lang: string,
  ) {}

  now(): Date {
    return this.deps.now ? this.deps.now() : new Date();
  }

  async get(req: EndpointName, query: QueryParams = {}, options?: FetchOptions): Promise<unknown> {
    const { value, status } = await this.deps.upstream.fetch(req, query, options);
    this.statuses.push(status);
    return value;
  }

  /**
   * Like `get`, but a failure only yields `null` so a page can still render
   * partial data. Key/plan errors are re-thrown: they must stay visible.
   */
  async optional(req: EndpointName, query: QueryParams = {}, options?: FetchOptions): Promise<unknown> {
    try {
      return await this.get(req, query, options);
    } catch (err) {
      if (err instanceof UpstreamError && err.code === 'UPSTREAM_UNAUTHORIZED') throw err;
      return null;
    }
  }

  cacheStatus(): CacheStatus {
    if (this.statuses.includes('STALE')) return 'STALE';
    if (this.statuses.includes('MISS')) return 'MISS';
    return 'HIT';
  }
}

export function createContext(deps: RouteDeps, req: Request): RequestContext {
  const tzRaw = typeof req.query.tz === 'string' && req.query.tz !== '' ? req.query.tz : deps.defaultTz;
  const tz = parse(params.tz, tzRaw);
  return new RequestContext(deps, tz, deps.defaultLang);
}

export function send(res: Response, ctx: RequestContext, body: unknown): void {
  res.set('X-Cache', ctx.cacheStatus());
  res.set('Cache-Control', 'no-store');
  res.json(body);
}

/** Validates the query string, ignoring the shared `tz` parameter. */
export function query<T extends z.ZodRawShape>(req: Request, shape: T) {
  return parse(z.object({ ...shape, tz: z.string().optional() }), req.query);
}
