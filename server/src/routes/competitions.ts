import type { Competition, CompetitionDetail, Leaders, Match, Standings, TeamSummary } from '@fd/shared';
import { Router } from 'express';
import { notFound } from '../lib/errors.js';
import { competitionDetail, competitionsFromCategories } from '../normalize/competitions.js';
import { byKickoff, matchesFromLeague } from '../normalize/matches.js';
import { leadersFrom, standingsFrom } from '../normalize/standings.js';
import { teamsFrom } from '../normalize/teams.js';
import { createContext, params, parse, query, send, type RouteDeps } from './context.js';

export function competitionsRouter(deps: RouteDeps): Router {
  const router = Router();

  // Competitions included in the API plan (`filter=my_leagues`).
  router.get('/competitions', async (req, res) => {
    const ctx = createContext(deps, req);
    const raw = await ctx.get('categories', { filter: 'my_leagues', tz: ctx.tz });
    const body: Competition[] = competitionsFromCategories(raw);
    send(res, ctx, body);
  });

  router.get('/competitions/:id', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional() });
    const ctx = createContext(deps, req);
    const [info, seasons] = await Promise.all([
      ctx.get('competition_info', { competitions: id, year: q.year, tz: ctx.tz }),
      ctx.optional('seasons', { id, tz: ctx.tz }),
    ]);
    const body: CompetitionDetail | null = competitionDetail(info, seasons, id);
    if (!body) throw notFound('Competition');
    send(res, ctx, body);
  });

  router.get('/competitions/:id/standings', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional(), group: params.group.optional() });
    const ctx = createContext(deps, req);
    const raw = await ctx.get('tables', { league: id, year: q.year, group: q.group });
    const body: Standings = standingsFrom(raw);
    send(res, ctx, body);
  });

  // Matches of one round (default: the round the API considers current).
  router.get('/competitions/:id/matches', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional(), group: params.group.optional(), round: params.round.optional() });
    const ctx = createContext(deps, req);
    const raw = await ctx.get('matchs', { league: id, year: q.year, group: q.group, round: q.round, tz: ctx.tz, lang: ctx.lang });
    const matches: Match[] = matchesFromLeague(raw, ctx.tz).sort(byKickoff);
    const round = q.round ?? (matches[0]?.round ? Number(matches[0].round) : null);
    send(res, ctx, { round, matches });
  });

  router.get('/competitions/:id/teams', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const ctx = createContext(deps, req);
    const raw = await ctx.get('teams', { league: id, tz: ctx.tz });
    const body: TeamSummary[] = teamsFrom(raw);
    send(res, ctx, body);
  });

  // Top scorers, assists and cards.
  router.get('/competitions/:id/leaders', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional(), group: params.group.optional() });
    const ctx = createContext(deps, req);
    const raw = await ctx.get('league_stats', { league: id, year: q.year, group: q.group, tz: ctx.tz });
    const body: Leaders = leadersFrom(raw);
    send(res, ctx, body);
  });

  return router;
}
