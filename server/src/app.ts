import fs from 'node:fs';
import path from 'node:path';
import type { ApiErrorBody } from '@fd/shared';
import express, { type ErrorRequestHandler, type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { Upstream } from './besoccer/upstream.js';
import { HttpError } from './lib/errors.js';
import { competitionsRouter } from './routes/competitions.js';
import type { RouteDeps } from './routes/context.js';
import { matchesRouter } from './routes/matches.js';
import { metaRouter } from './routes/meta.js';
import { playersRouter } from './routes/players.js';
import { teamsRouter } from './routes/teams.js';

export interface AppOptions {
  upstream: Upstream;
  /** Removes the API key from any text before it is logged. */
  redact: (text: string) => string;
  defaultTz: string;
  defaultLang: string;
  rateLimitPerMin: number;
  clientOrigin?: string;
  /** Built client (client/dist). Served with an SPA fallback when it exists. */
  staticDir?: string;
  log?: (line: string) => void;
  now?: () => Date;
}

const errorBody = (code: ApiErrorBody['error']['code'], message: string): ApiErrorBody => ({ error: { code, message } });

export function createApp(options: AppOptions): Express {
  const log = options.log ?? ((line: string) => console.log(line));
  const app = express();
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Crests, player photos and flags are served by the BeSoccer CDN.
          'img-src': ["'self'", 'data:', 'https://*.resfu.com'],
          'connect-src': ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  // Short access log (the browser never sends the key, so URLs are safe to log).
  app.use('/api', (req, res, next) => {
    const started = Date.now();
    res.on('finish', () => {
      const cache = res.getHeader('X-Cache') ?? '-';
      log(`${req.method} ${options.redact(req.originalUrl)} ${res.statusCode} ${Date.now() - started}ms cache=${String(cache)}`);
    });
    next();
  });

  if (options.clientOrigin) {
    const origin = options.clientOrigin;
    app.use('/api', (req, res, next) => {
      if (req.headers.origin === origin) {
        res.set('Access-Control-Allow-Origin', origin);
        res.set('Vary', 'Origin');
      }
      next();
    });
  }

  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: options.rateLimitPerMin,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json(errorBody('RATE_LIMITED', 'Too many requests. Please slow down and try again in a minute.'));
      },
    }),
  );

  const deps: RouteDeps = {
    upstream: options.upstream,
    defaultTz: options.defaultTz,
    defaultLang: options.defaultLang,
    now: options.now,
  };
  const api = express.Router();
  api.use(metaRouter(deps));
  api.use(matchesRouter(deps));
  api.use(competitionsRouter(deps));
  api.use(teamsRouter(deps));
  api.use(playersRouter(deps));
  api.use((_req, res) => {
    res.status(404).json(errorBody('NOT_FOUND', 'Unknown API route.'));
  });
  app.use('/api', api);

  if (options.staticDir && fs.existsSync(path.join(options.staticDir, 'index.html'))) {
    const staticDir = options.staticDir;
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof HttpError) {
      if (err.status >= 500) log(`upstream error: ${options.redact(err.message)}`);
      res.status(err.status).json(errorBody(err.code, options.redact(err.message)));
      return;
    }
    const message = err instanceof Error ? err.stack ?? err.message : String(err);
    log(`internal error: ${options.redact(message)}`);
    res.status(500).json(errorBody('INTERNAL', 'Something went wrong on the server.'));
  };
  app.use(onError);

  return app;
}
