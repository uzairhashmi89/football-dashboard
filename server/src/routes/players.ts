import type { PlayerProfile } from '@fd/shared';
import { Router } from 'express';
import { notFound } from '../lib/errors.js';
import { playerProfileFrom } from '../normalize/players.js';
import { createContext, params, parse, query, send, type RouteDeps } from './context.js';

export function playersRouter(deps: RouteDeps): Router {
  const router = Router();

  // Player profile: `player` (season stats, contract) + `player_detail_info` (bio, value, national team).
  router.get('/players/:id', async (req, res) => {
    const id = parse(params.id, req.params.id);
    const q = query(req, { year: params.year.optional() });
    const ctx = createContext(deps, req);
    const [player, detail] = await Promise.all([
      ctx.get('player', { id, year: q.year, tz: ctx.tz, lang: ctx.lang }),
      ctx.optional('player_detail_info', { id, tz: ctx.tz, lang: ctx.lang }),
    ]);
    const body: PlayerProfile | null = playerProfileFrom(player, detail);
    if (!body) throw notFound('Player');
    send(res, ctx, body);
  });

  return router;
}
