import type { Match, MatchDetail, MatchesResponse } from '@fd/shared';
import { Router } from 'express';
import type { FetchOptions } from '../besoccer/upstream.js';
import { notFound } from '../lib/errors.js';
import { matchDetailFrom } from '../normalize/matchDetail.js';
import { byKickoff, matchesFromDay } from '../normalize/matches.js';
import { todayIn, zonedToUtcIso } from '../normalize/time.js';
import { createContext, params, parse, query, send, UPSTREAM_DEFAULT_TZ, type RequestContext, type RouteDeps } from './context.js';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const LIVE_STATUSES = new Set<Match['status']>(['live', 'halftime', 'extra_time', 'penalties']);

/**
 * `matchsday` returns one page of matches. The documented example returned 40
 * matches while its summary counted 240, so results are fetched page by page
 * (init/limit) until a page brings nothing new.
 */
async function fetchDayPages(
  ctx: RequestContext,
  base: Record<string, string | number | undefined>,
  options?: FetchOptions,
): Promise<Match[]> {
  const out: Match[] = [];
  const seen = new Set<string>();
  let init = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const raw = await ctx.get('matchsday', { ...base, lang: ctx.lang, init: init || undefined, limit: PAGE_SIZE }, options);
    const items = matchesFromDay(raw, UPSTREAM_DEFAULT_TZ);
    const fresh = items.filter((m) => !seen.has(m.id));
    for (const m of fresh) {
      seen.add(m.id);
      out.push(m);
    }
    // A short page means there is nothing more. The documented page held 40 items,
    // so anything under 20 is treated as the last page (saves one call on quiet days).
    if (fresh.length === 0 || items.length < 20) break;
    init += items.length;
  }
  return out;
}

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** The user's local calendar day as a UTC instant range [start, end). */
function localDayRange(date: string, tz: string): [number, number] {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [ny, nm, nd] = addDays(date, 1).split('-').map(Number) as [number, number, number];
  const start = Date.parse(zonedToUtcIso(y, m, d, 0, 0, 0, tz) ?? '');
  const end = Date.parse(zonedToUtcIso(ny, nm, nd, 0, 0, 0, tz) ?? '');
  return [start, end];
}

export function matchesRouter(deps: RouteDeps): Router {
  const router = Router();

  // Matches of one local day (`date`, default today) or currently live matches (`live=1`).
  router.get('/matches', async (req, res) => {
    const q = query(req, {
      date: params.date.optional(),
      competitions: params.competitions.optional(),
      live: params.flag.optional(),
    });
    const ctx = createContext(deps, req);

    if (q.live) {
      const live = await fetchDayPages(ctx, { play: 1, competitions: q.competitions }, { ttlSeconds: 30 });
      const body: MatchesResponse = { date: null, matches: live.filter((m) => LIVE_STATUSES.has(m.status)).sort(byKickoff) };
      send(res, ctx, body);
      return;
    }

    const today = todayIn(ctx.tz, ctx.now());
    const date = q.date ?? today;
    const [start, end] = localDayRange(date, ctx.tz);

    // The API's days are Europe/Madrid days: fetch every Madrid day overlapping the local day.
    const upstreamDates = [...new Set([todayIn(UPSTREAM_DEFAULT_TZ, new Date(start)), todayIn(UPSTREAM_DEFAULT_TZ, new Date(end - 1))])];
    const near = Math.abs(Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) <= 86_400_000;
    const lists = await Promise.all(
      upstreamDates.map((d) =>
        fetchDayPages(ctx, { date: d, competitions: q.competitions }, near ? undefined : { ttlSeconds: 600 }),
      ),
    );

    const seen = new Set<string>();
    const matches = lists
      .flat()
      .filter((m) => {
        if (seen.has(m.id)) return false;
        seen.add(m.id);
        if (!m.kickoff) return false;
        const t = Date.parse(m.kickoff);
        if (!m.hasTime) return todayIn(UPSTREAM_DEFAULT_TZ, new Date(t)) === date;
        return t >= start && t < end;
      })
      .sort(byKickoff);

    const body: MatchesResponse = { date, matches };
    send(res, ctx, body);
  });

  // One match with its timeline (goals, cards, subs) and line-ups. Cached 30 s upstream.
  router.get('/matches/:id', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional() });
    const ctx = createContext(deps, req);
    const raw = await ctx.get('match', { id, year: q.year, tz: ctx.tz, lang: ctx.lang });
    const body: MatchDetail | null = matchDetailFrom(raw, ctx.tz);
    if (!body) throw notFound('Match');
    send(res, ctx, body);
  });

  return router;
}
