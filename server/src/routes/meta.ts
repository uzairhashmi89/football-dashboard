import type { HealthResponse, LiveCount } from '@fd/shared';
import { Router } from 'express';
import { liveCount } from '../normalize/matches.js';
import { createContext, send, type RouteDeps } from './context.js';

export function metaRouter(deps: RouteDeps): Router {
  const router = Router();

  // Confirms the proxy can reach the API with the configured key.
  router.get('/health', async (req, res) => {
    const ctx = createContext(deps, req);
    const raw = await ctx.get('live_matches', {}, { ttlSeconds: 60 });
    const body: HealthResponse = { ok: true, liveCount: liveCount(raw).total, time: ctx.now().toISOString() };
    send(res, ctx, body);
  });

  // Number of matches in play right now (the API only returns a count here).
  router.get('/live/count', async (req, res) => {
    const ctx = createContext(deps, req);
    const raw = await ctx.get('live_matches');
    const body: LiveCount = liveCount(raw);
    send(res, ctx, body);
  });

  return router;
}
