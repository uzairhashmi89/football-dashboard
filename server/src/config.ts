import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** Project root (works from both `src/` under tsx and `dist/server/src/` after build). */
export const PROJECT_ROOT = findProjectRoot(path.dirname(fileURLToPath(import.meta.url)));

function findProjectRoot(start: string): string {
  let dir = start;
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, '.env.example'))) return dir;
    dir = path.dirname(dir);
  }
  return path.resolve(start, '../..');
}

const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

const ConfigSchema = z.object({
  BESOCCER_API_KEY: z.preprocess(
    emptyToUndefined,
    z.string({ error: 'BESOCCER_API_KEY is missing. Copy .env.example to .env and add your key.' }).trim().min(1),
  ),
  BESOCCER_BASE_URL: z.preprocess(
    emptyToUndefined,
    z.url().default('https://apiclient.besoccerapps.com/scripts/api/api.php'),
  ),
  PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(4000)),
  DEFAULT_TZ: z.preprocess(emptyToUndefined, z.string().default('Europe/Madrid')),
  DEFAULT_LANG: z.preprocess(emptyToUndefined, z.string().regex(/^[a-z]{2}$/).default('en')),
  UPSTREAM_TIMEOUT_MS: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(10_000)),
  RATE_LIMIT_PER_MIN: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(120)),
  CLIENT_ORIGIN: z.preprocess(emptyToUndefined, z.string().optional()),
  NODE_ENV: z.preprocess(emptyToUndefined, z.string().default('development')),
});

export interface Config {
  apiKey: string;
  baseUrl: string;
  port: number;
  defaultTz: string;
  defaultLang: string;
  upstreamTimeoutMs: number;
  rateLimitPerMin: number;
  clientOrigin: string | undefined;
  isProduction: boolean;
}

/** Loads `.env` from the project root (without overriding variables that are already set). */
export function loadDotEnv(): void {
  const envPath = path.join(PROJECT_ROOT, '.env');
  if (fs.existsSync(envPath)) process.loadEnvFile(envPath);
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = ConfigSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid configuration:\n${details}`);
  }
  const c = parsed.data;
  return {
    apiKey: c.BESOCCER_API_KEY,
    baseUrl: c.BESOCCER_BASE_URL,
    port: c.PORT,
    defaultTz: c.DEFAULT_TZ,
    defaultLang: c.DEFAULT_LANG,
    upstreamTimeoutMs: c.UPSTREAM_TIMEOUT_MS,
    rateLimitPerMin: c.RATE_LIMIT_PER_MIN,
    clientOrigin: c.CLIENT_ORIGIN,
    isProduction: c.NODE_ENV === 'production',
  };
}
