/**
 * Allowlist of the BeSoccer `req` operations this proxy may call, with the cache
 * time documented for each one in the Postman collection ("Request cache").
 *
 * The proxy never forwards an arbitrary `req` from the browser: only these names
 * can reach the upstream API.
 */
export interface EndpointConfig {
  /** Documented upstream cache time in seconds (used as our cache TTL). */
  ttlSeconds: number;
  /** Access level the endpoint is listed under in the docs. */
  level: 1 | 2 | 3;
  /** Whether the docs list a `tz` parameter for this endpoint. */
  acceptsTz: boolean;
  /** Whether the docs list a `lang` parameter for this endpoint. */
  acceptsLang: boolean;
}

export const ENDPOINTS = {
  // Level 1
  live_matches: { ttlSeconds: 120, level: 1, acceptsTz: false, acceptsLang: false },
  matchsday: { ttlSeconds: 90, level: 1, acceptsTz: false, acceptsLang: true },
  matchs: { ttlSeconds: 60, level: 1, acceptsTz: true, acceptsLang: true },
  categories: { ttlSeconds: 120, level: 1, acceptsTz: true, acceptsLang: false },
  competition_info: { ttlSeconds: 300, level: 1, acceptsTz: true, acceptsLang: false },
  seasons: { ttlSeconds: 3600, level: 1, acceptsTz: true, acceptsLang: false },
  tables: { ttlSeconds: 60, level: 1, acceptsTz: false, acceptsLang: false },
  teams: { ttlSeconds: 60, level: 1, acceptsTz: true, acceptsLang: false },
  // Level 2
  league_stats: { ttlSeconds: 300, level: 2, acceptsTz: true, acceptsLang: false },
  team: { ttlSeconds: 600, level: 2, acceptsTz: true, acceptsLang: false },
  team_info: { ttlSeconds: 300, level: 2, acceptsTz: false, acceptsLang: true },
  team_squad: { ttlSeconds: 600, level: 2, acceptsTz: false, acceptsLang: false }, // cache not documented
  matches_team: { ttlSeconds: 3600, level: 2, acceptsTz: true, acceptsLang: true },
  match: { ttlSeconds: 30, level: 2, acceptsTz: true, acceptsLang: true },
  // Level 3
  team_complete_stats: { ttlSeconds: 1800, level: 3, acceptsTz: false, acceptsLang: false },
  player: { ttlSeconds: 600, level: 3, acceptsTz: true, acceptsLang: true },
  player_detail_info: { ttlSeconds: 600, level: 3, acceptsTz: true, acceptsLang: true },
} as const satisfies Record<string, EndpointConfig>;

export type EndpointName = keyof typeof ENDPOINTS;

export const isEndpointName = (value: string): value is EndpointName =>
  Object.prototype.hasOwnProperty.call(ENDPOINTS, value);
