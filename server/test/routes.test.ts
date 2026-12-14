import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { TtlCache } from '../src/besoccer/cache.js';
import { createBesoccerClient } from '../src/besoccer/client.js';
import { createUpstream } from '../src/besoccer/upstream.js';
import { fixture } from './helpers.js';

const KEY = 'SECRET-KEY-123';

type Handler = (url: URL) => Response | Promise<Response>;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function setup(handler: Handler, opts: { now?: () => number; timeoutMs?: number } = {}) {
  const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const signal = init?.signal;
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    // Like the real fetch: reject as soon as the request is aborted.
    return new Promise<Response>((resolve, reject) => {
      signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      Promise.resolve()
        .then(() => handler(url))
        .then(resolve, reject);
    });
  });
  const logs: string[] = [];
  const client = createBesoccerClient({
    apiKey: KEY,
    baseUrl: 'https://apiclient.example/scripts/api/api.php',
    timeoutMs: opts.timeoutMs ?? 2000,
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });
  const cache = new TtlCache({ now: opts.now });
  const app = createApp({
    upstream: createUpstream(client, cache),
    redact: client.redact,
    defaultTz: 'Europe/Madrid',
    defaultLang: 'en',
    rateLimitPerMin: 1000,
    log: (line) => logs.push(line),
    now: () => new Date('2023-03-14T12:00:00Z'),
  });
  const calls = () => fetchImpl.mock.calls.map(([u]) => new URL(String(u)));
  return { app, fetchImpl, logs, calls };
}

describe('matches route', () => {
  it('returns normalised matches and caches upstream responses', async () => {
    const { app, calls } = setup((url) => (url.searchParams.get('init') ? json({ matches: [] }) : json(fixture('matchsday'))));

    const first = await request(app).get('/api/matches?date=2023-03-14&tz=Europe/Madrid');
    expect(first.status).toBe(200);
    expect(first.headers['x-cache']).toBe('MISS');
    expect(first.body.date).toBe('2023-03-14');
    expect(first.body.matches.length).toBeGreaterThan(0);
    expect(first.body.matches[0]).toHaveProperty('home.name');

    const upstreamCalls = calls().length;
    const url = calls()[0]!;
    expect(url.searchParams.get('req')).toBe('matchsday');
    expect(url.searchParams.get('date')).toBe('2023-03-14');
    expect(url.searchParams.get('key')).toBe(KEY);
    expect(url.searchParams.get('format')).toBe('json');

    const second = await request(app).get('/api/matches?date=2023-03-14&tz=Europe/Madrid');
    expect(second.headers['x-cache']).toBe('HIT');
    expect(calls().length).toBe(upstreamCalls);
  });

  it('fetches every Madrid day that overlaps the local day', async () => {
    const { app, calls } = setup((url) =>
      url.searchParams.get('date') === '2023-03-14' && !url.searchParams.get('init') ? json(fixture('matchsday')) : json({ matches: [] }),
    );
    const res = await request(app).get('/api/matches?date=2023-03-15&tz=Asia/Tokyo');
    expect(res.status).toBe(200);
    const dates = new Set(calls().map((u) => u.searchParams.get('date')));
    expect(dates).toEqual(new Set(['2023-03-14', '2023-03-15']));
    // 20:45 Madrid on the 14th is 04:45 on the 15th in Tokyo.
    expect(res.body.matches.some((m: { id: string }) => m.id === '46072')).toBe(true);
  });

  it('serves one match with its timeline and line-ups', async () => {
    const { app, calls } = setup(() => json(fixture('match')));
    const res = await request(app).get('/api/matches/49593?year=2023&tz=Europe/London');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: '49593', score: { home: 0, away: 1 } });
    expect(res.body.events.length).toBeGreaterThan(0);
    expect(res.body.lineups.home).toHaveLength(11);
    const url = calls()[0]!;
    expect(url.searchParams.get('req')).toBe('match');
    expect(url.searchParams.get('id')).toBe('49593');
    expect(url.searchParams.get('year')).toBe('2023');
    expect(url.searchParams.get('tz')).toBe('Europe/London');
  });

  it('returns 404 when a match does not exist', async () => {
    const { app } = setup(() => json([]));
    const res = await request(app).get('/api/matches/1');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('serves live matches with play=1', async () => {
    const { app, calls } = setup(() => json(fixture('matchsday')));
    const res = await request(app).get('/api/matches?live=1');
    expect(res.status).toBe(200);
    expect(calls()[0]!.searchParams.get('play')).toBe('1');
    expect(res.body.matches.every((m: { status: string }) => ['live', 'halftime', 'extra_time', 'penalties'].includes(m.status))).toBe(true);
  });
});

describe('validation', () => {
  const { app, fetchImpl } = setup(() => json({}));
  it.each([
    '/api/matches?date=2023-02-30',
    '/api/matches?date=yesterday',
    '/api/matches?competitions=1;drop',
    '/api/matches?tz=Mars/Olympus',
    '/api/teams/abc',
    '/api/matches/abc',
    '/api/matches/1?year=1850',
    '/api/competitions/1/matches?round=0',
    '/api/competitions/1/standings?group=../../etc',
  ])('rejects %s with 400', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });
  it('never calls upstream for invalid input', () => {
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('returns 404 JSON for unknown API routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('upstream errors', () => {
  it('maps a rejected key to UPSTREAM_UNAUTHORIZED', async () => {
    const { app } = setup(() => json({ error: 'Unauthorized', message: 'Invalid or missing API key.' }, 401));
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_UNAUTHORIZED');
  });

  it('maps an error body with HTTP 200', async () => {
    const { app } = setup(() => json({ error: 'Unauthorized', message: 'Invalid or missing API key.' }));
    const res = await request(app).get('/api/live/count');
    expect(res.body.error.code).toBe('UPSTREAM_UNAUTHORIZED');
  });

  it('times out slow upstream calls', async () => {
    const { app } = setup(() => new Promise<Response>(() => {}), { timeoutMs: 50 });
    // The mock never resolves, so the abort must come from the client's timer.
    const res = await request(app).get('/api/live/count');
    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe('UPSTREAM_TIMEOUT');
  });

  it('never leaks the API key in responses or logs', async () => {
    const { app, logs } = setup((url) => {
      throw new Error(`connect ECONNREFUSED ${url.toString()}`);
    });
    const res = await request(app).get('/api/competitions');
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain(KEY);
    expect(res.body.error.message).toContain('[REDACTED]');
    expect(logs.join('\n')).not.toContain(KEY);
  });

  it('serves stale data when upstream fails after expiry', async () => {
    let now = 1_000_000;
    let fail = false;
    const { app } = setup(() => (fail ? json({}, 500) : json(fixture('categories'))), { now: () => now });
    expect((await request(app).get('/api/competitions')).headers['x-cache']).toBe('MISS');
    now += 10 * 60_000;
    fail = true;
    const res = await request(app).get('/api/competitions');
    expect(res.status).toBe(200);
    expect(res.headers['x-cache']).toBe('STALE');
    expect(res.body).toHaveLength(3);
  });

  it('returns partial team data when the secondary source fails', async () => {
    const { app } = setup((url) => (url.searchParams.get('req') === 'team_info' ? json(fixture('team_info')) : json({}, 500)));
    const res = await request(app).get('/api/teams/486');
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Real Betis');
  });

  it('returns 404 when a player does not exist', async () => {
    const { app } = setup(() => json([]));
    const res = await request(app).get('/api/players/1');
    expect(res.status).toBe(404);
  });
});

describe('other routes', () => {
  let app: ReturnType<typeof setup>['app'];
  beforeEach(() => {
    ({ app } = setup((url) => json(fixture(url.searchParams.get('req')!))));
  });
  it.each([
    ['/api/health', 'ok'],
    ['/api/competitions/1', 'phases'],
    ['/api/competitions/1/standings', 'groups'],
    ['/api/competitions/1/matches', 'matches'],
    ['/api/competitions/1/leaders', 'goals'],
    ['/api/teams/486/stats', 'competitions'],
    ['/api/players/74892', 'seasonStats'],
  ])('%s responds with %s', async (path, key) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty(key);
  });
});
