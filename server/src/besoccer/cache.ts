import { UpstreamError } from '../lib/errors.js';

export type CacheStatus = 'HIT' | 'MISS' | 'STALE';

interface Entry {
  value: unknown;
  expiresAt: number;
  staleUntil: number;
}

export interface TtlCacheOptions {
  /** Maximum number of entries kept in memory (oldest are evicted first). */
  maxEntries?: number;
  /** How long an expired entry may still be served if the upstream call fails. */
  staleIfErrorMs?: number;
  now?: () => number;
}

/**
 * Small in-memory TTL cache with:
 * - request coalescing (one upstream call per key at a time),
 * - stale-if-error (serve the last good value for a while when upstream fails,
 *   except for key/plan errors, which must stay visible).
 */
export class TtlCache {
  private readonly store = new Map<string, Entry>();
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly maxEntries: number;
  private readonly staleIfErrorMs: number;
  private readonly now: () => number;

  constructor(options: TtlCacheOptions = {}) {
    this.maxEntries = options.maxEntries ?? 1000;
    this.staleIfErrorMs = options.staleIfErrorMs ?? 10 * 60_000;
    this.now = options.now ?? Date.now;
  }

  get size(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }

  async getOrLoad<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<{ value: T; status: CacheStatus }> {
    const cached = this.store.get(key);
    if (cached && cached.expiresAt > this.now()) {
      return { value: cached.value as T, status: 'HIT' };
    }

    let pending = this.inflight.get(key) as Promise<T> | undefined;
    if (!pending) {
      pending = loader()
        .then((value) => {
          this.set(key, value, ttlMs);
          return value;
        })
        .finally(() => this.inflight.delete(key));
      this.inflight.set(key, pending);
    }

    try {
      return { value: await pending, status: 'MISS' };
    } catch (err) {
      const isAuthError = err instanceof UpstreamError && err.code === 'UPSTREAM_UNAUTHORIZED';
      if (cached && !isAuthError && cached.staleUntil > this.now()) {
        return { value: cached.value as T, status: 'STALE' };
      }
      throw err;
    }
  }

  private set(key: string, value: unknown, ttlMs: number): void {
    const now = this.now();
    this.store.delete(key);
    this.store.set(key, { value, expiresAt: now + ttlMs, staleUntil: now + ttlMs + this.staleIfErrorMs });
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }
}
