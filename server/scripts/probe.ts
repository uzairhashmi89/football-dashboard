/**
 * Probe: calls every BeSoccer endpoint the dashboard uses, once, with your real key,
 * and compares the live response structure with the documented example
 * (server/test/fixtures/<req>.json).
 *
 *   npm run probe            (from the project root)
 *
 * Output: a summary on stdout, and the raw responses in server/probe-output/
 * (git-ignored) so they can be inspected. The API key is never printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, loadDotEnv } from '../src/config.js';
import { createBesoccerClient, type QueryParams } from '../src/besoccer/client.js';
import type { EndpointName } from '../src/besoccer/endpoints.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(here, '../test/fixtures');
const outDir = path.join(here, '../probe-output');

loadDotEnv();
const config = loadConfig();
const client = createBesoccerClient({ apiKey: config.apiKey, baseUrl: config.baseUrl, timeoutMs: 20_000 });
fs.mkdirSync(outDir, { recursive: true });

type Json = unknown;
const results: { req: string; label: string; ok: boolean; note: string }[] = [];

function keysOf(value: Json): string[] {
  if (Array.isArray(value)) return value.length ? keysOf(value[0]) : [];
  if (value && typeof value === 'object') return Object.keys(value as object);
  return [];
}

/** First object found by walking down arrays and the given path of keys. */
function dig(value: Json, ...pathKeys: string[]): Json {
  let cur: Json = value;
  for (const k of pathKeys) {
    if (Array.isArray(cur)) cur = cur[0];
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, Json>)[k];
  }
  return Array.isArray(cur) ? cur[0] : cur;
}

function compare(req: string, live: Json, itemPath: string[]): string {
  const fixturePath = path.join(fixturesDir, `${req}.json`);
  if (!fs.existsSync(fixturePath)) return 'no fixture to compare';
  const doc = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as Json;
  const docKeys = new Set(keysOf(itemPath.length ? dig(doc, ...itemPath) : doc));
  const liveKeys = new Set(keysOf(itemPath.length ? dig(live, ...itemPath) : live));
  if (liveKeys.size === 0) return 'empty response (no items to compare)';
  const missing = [...docKeys].filter((k) => !liveKeys.has(k));
  const added = [...liveKeys].filter((k) => !docKeys.has(k));
  return [
    missing.length ? `missing vs docs: ${missing.join(', ')}` : 'all documented keys present',
    added.length ? `new: ${added.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
}

async function probe(req: EndpointName, params: QueryParams, itemPath: string[] = [], label = ''): Promise<Json> {
  const name = label || req;
  try {
    const json = await client.call(req, params);
    fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(json, null, 1));
    results.push({ req, label: name, ok: true, note: compare(req, json, itemPath) });
    return json;
  } catch (err) {
    results.push({ req, label: name, ok: false, note: client.redact(err instanceof Error ? err.message : String(err)) });
    return undefined;
  }
}

const asArray = (v: Json): Record<string, Json>[] => (Array.isArray(v) ? (v as Record<string, Json>[]) : []);
const field = (obj: Json, key: string): string | undefined => {
  const v = obj && typeof obj === 'object' ? (obj as Record<string, Json>)[key] : undefined;
  return v === undefined || v === null ? undefined : String(v);
};

const today = new Date().toISOString().slice(0, 10);
const lang = config.defaultLang;

console.log('Probing the BeSoccer API (key hidden)...\n');

await probe('live_matches', {});
const day = await probe('matchsday', { date: today, lang }, ['matches'], 'matchsday');
await probe('matchsday', { play: 1, lang }, ['matches'], 'matchsday_live');

// Time zone check: does matchsday honour `tz` even though the docs don't list it?
const dayUtc = await probe('matchsday', { date: today, tz: 'UTC' }, ['matches'], 'matchsday_tz_utc');
const dayTokyo = await probe('matchsday', { date: today, tz: 'Asia/Tokyo' }, ['matches'], 'matchsday_tz_tokyo');
const firstUtc = asArray(dig(dayUtc, 'matches') ? (dayUtc as Record<string, Json>).matches : [])[0];
const sameInTokyo = asArray((dayTokyo as Record<string, Json> | undefined)?.matches).find((m) => m.id === firstUtc?.id);
const tzNote = firstUtc && sameInTokyo
  ? `match ${field(firstUtc, 'id')}: UTC ${field(firstUtc, 'hour')}:${field(firstUtc, 'minute')} vs Tokyo ${field(sameInTokyo, 'hour')}:${field(sameInTokyo, 'minute')} => ${field(firstUtc, 'hour') === field(sameInTokyo, 'hour') ? 'tz IGNORED' : 'tz HONOURED'}`
  : 'could not compare (no common match)';
const dayCount = asArray((day as Record<string, Json> | undefined)?.matches).length;
const big = await probe('matchsday', { date: today, limit: 1000 }, ['matches'], 'matchsday_limit1000');
const bigCount = asArray((big as Record<string, Json> | undefined)?.matches).length;

const cats = await probe('categories', { filter: 'my_leagues' }, ['category']);
const comps = asArray((cats as Record<string, Json> | undefined)?.category);
const comp = comps[0];
const compId = field(comp, 'id') ?? '1';
console.log(`Contracted competitions (my_leagues): ${comps.length}`);
for (const c of comps.slice(0, 60)) console.log(`  - ${field(c, 'id')}: ${field(c, 'name')} (${field(c, 'year')})`);
console.log('');

await probe('competition_info', { competitions: compId }, ['competitions']);
await probe('seasons', { id: compId }, ['seasons']);
await probe('tables', { league: compId }, ['table']);
const round = await probe('matchs', { league: compId, lang }, ['match']);
const sampleMatch = asArray((round as Record<string, Json> | undefined)?.match)[0];
if (sampleMatch) await probe('match', { id: field(sampleMatch, 'id'), year: field(sampleMatch, 'year'), lang }, ['events']);
const teams = await probe('teams', { league: compId }, ['team']);
await probe('league_stats', { league: compId }, ['stats']);

const teamId = field(asArray((teams as Record<string, Json> | undefined)?.team)[0], 'id') ?? '486';
await probe('team_info', { id: teamId, lang }, ['team']);
await probe('team', { id: teamId }, ['team']);
await probe('matches_team', { id: teamId, lang }, ['matches']);
const squad = await probe('team_squad', { team: teamId, category: compId }, ['players']);
await probe('team_complete_stats', { id: teamId }, ['league']);

const squadList = (squad as Record<string, Json> | undefined)?.players;
const playerId = field(asArray(squadList)[0], 'id') ?? '74892';
await probe('player', { id: playerId, lang }, []);
await probe('player_detail_info', { id: playerId, lang }, ['player']);

console.log('Results');
console.log('-------');
for (const r of results) console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${r.label.padEnd(24)} ${r.note}`);
console.log('');
console.log(`matchsday today: ${dayCount} matches without limit, ${bigCount} with limit=1000`);
console.log(`matchsday tz check: ${tzNote}`);
console.log(`Sample ids used: competition ${compId}, team ${teamId}, player ${playerId}`);
console.log(`Raw responses saved in ${path.relative(process.cwd(), outDir)}/`);
