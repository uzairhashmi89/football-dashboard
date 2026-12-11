import type { SquadPlayer, TeamDetail, TeamMatchesGroup, TeamSeasonStats } from '@fd/shared';
import { Router } from 'express';
import { notFound } from '../lib/errors.js';
import { teamMatchesGroups } from '../normalize/matches.js';
import { squadFrom, teamDetailFrom, teamStatsFrom } from '../normalize/teams.js';
import { createContext, params, parse, query, send, type RouteDeps } from './context.js';

export function teamsRouter(deps: RouteDeps): Router {
  const router = Router();

  // Club profile: `team_info` (table, form, progression) + `team` (stadium, colours, competitions).
  router.get('/teams/:id', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional() });
    const ctx = createContext(deps, req);
    const [info, base] = await Promise.all([
      ctx.get('team_info', { id, lang: ctx.lang }),
      ctx.optional('team', { id, year: q.year, tz: ctx.tz }),
    ]);
    const body: TeamDetail | null = teamDetailFrom(info, base, ctx.tz);
    if (!body) throw notFound('Team');
    send(res, ctx, body);
  });

  router.get('/teams/:id/matches', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional() });
    const ctx = createContext(deps, req);
    const raw = await ctx.get('matches_team', { id, year: q.year, tz: ctx.tz, lang: ctx.lang });
    const body: TeamMatchesGroup[] = teamMatchesGroups(raw, ctx.tz);
    send(res, ctx, body);
  });

  router.get('/teams/:id/squad', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional(), category: params.id.optional() });
    const ctx = createContext(deps, req);
    const raw = await ctx.get('team_squad', { team: id, category: q.category, year: q.year });
    const body: SquadPlayer[] = squadFrom(raw);
    send(res, ctx, body);
  });

  router.get('/teams/:id/stats', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const ctx = createContext(deps, req);
    const raw = await ctx.get('team_complete_stats', { id });
    const body: TeamSeasonStats | null = teamStatsFrom(raw);
    if (!body) throw notFound('Team statistics');
    send(res, ctx, body);
  });

  return router;
}
