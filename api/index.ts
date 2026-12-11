// Vercel entry point. Vercel runs this file as a serverless function for every /api/* request
// (see the rewrites in vercel.json). It builds the same Express app as `npm start`, without
// app.listen() and without serving client/dist: on Vercel the built client is served by the CDN.
//
// Settings come from the Vercel project's Environment Variables, not from .env.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/src/app.js';
import { TtlCache } from '../server/src/besoccer/cache.js';
import { createBesoccerClient } from '../server/src/besoccer/client.js';
import { createUpstream } from '../server/src/besoccer/upstream.js';
import { loadConfig } from '../server/src/config.js';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

function createHandler(): Handler {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    // Missing or invalid settings: log the details, answer every request with a clear JSON error.
    console.error(err instanceof Error ? err.message : err);
    return (_req, res) => {
      res.statusCode = 500;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: {
            code: 'INTERNAL',
            message: 'The server is not configured. Set BESOCCER_API_KEY in the Vercel project settings and redeploy.',
          },
        }),
      );
    };
  }

  const client = createBesoccerClient({
    apiKey: config.apiKey,
    baseUrl: config.baseUrl,
    timeoutMs: config.upstreamTimeoutMs,
  });
  // The cache lives as long as the function instance, so it is shared by the requests that instance serves.
  const upstream = createUpstream(client, new TtlCache({ maxEntries: 2000 }));

  const app = createApp({
    upstream,
    redact: client.redact,
    defaultTz: config.defaultTz,
    defaultLang: config.defaultLang,
    rateLimitPerMin: config.rateLimitPerMin,
    clientOrigin: config.clientOrigin,
  });
  // Vercel's edge sets X-Forwarded-For to the visitor's IP; trust that one hop so the rate limit is per visitor.
  app.set('trust proxy', 1);
  return app;
}

export default createHandler();
