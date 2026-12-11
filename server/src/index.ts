import path from 'node:path';
import { createApp } from './app.js';
import { TtlCache } from './besoccer/cache.js';
import { createBesoccerClient } from './besoccer/client.js';
import { createUpstream } from './besoccer/upstream.js';
import { loadConfig, loadDotEnv, PROJECT_ROOT } from './config.js';

loadDotEnv();

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}

const client = createBesoccerClient({
  apiKey: config.apiKey,
  baseUrl: config.baseUrl,
  timeoutMs: config.upstreamTimeoutMs,
});
const upstream = createUpstream(client, new TtlCache({ maxEntries: 2000 }));

const app = createApp({
  upstream,
  redact: client.redact,
  defaultTz: config.defaultTz,
  defaultLang: config.defaultLang,
  rateLimitPerMin: config.rateLimitPerMin,
  clientOrigin: config.clientOrigin,
  staticDir: path.join(PROJECT_ROOT, 'client', 'dist'),
});

app.listen(config.port, () => {
  console.log(`Football dashboard API listening on http://localhost:${config.port} (key loaded, hidden)`);
});
