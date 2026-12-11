# Matchday: football analytics dashboard

A responsive dashboard for live scores, fixtures, league tables, teams and players, built on the
[BeSoccer API](https://documenter.getpostman.com/view/6414020/2s93JwM1t4).

- **Client:** React 19, TypeScript, Vite, TanStack Query, Tailwind CSS v4, Recharts
- **Server:** a small Node + Express proxy (backend-for-frontend) that holds the API key, validates requests,
  caches responses and turns BeSoccer's raw responses into clean typed objects

The browser only talks to the Express proxy, never to BeSoccer directly. The API key stays on the server.

## Quick start

Requires Node 20.12 or newer.

```bash
cp .env.example .env          # then set BESOCCER_API_KEY in .env
npm install
npm run dev                   # proxy on :4000, client on http://localhost:5173
```

The server refuses to start without `BESOCCER_API_KEY`. Leave `BESOCCER_BASE_URL` at its default
unless you are pointing at a test server.

To check your key and the live response formats before you rely on them:

```bash
npm run probe
```

The probe calls each endpoint the dashboard uses once and compares the live response with the
documented example. It writes the raw responses to `server/probe-output/` (git-ignored) and never
prints the key. See [docs/API_NOTES.md](docs/API_NOTES.md#probe) for what to look for.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Proxy (`tsx watch`) and Vite dev server together; Vite forwards `/api` to the proxy |
| `npm run build` | Compiles the server to `server/dist` and the client to `client/dist` |
| `npm start` | Runs the built server, which also serves `client/dist` (single origin, port 4000) |
| `npm run typecheck` | `tsc --noEmit` for server and client |
| `npm test` | Vitest: normaliser and route tests (server), match helpers and `QueryState` (client) |
| `npm run probe` | Live check against the real API (needs `.env`) |

### Configuration (`.env`)

| Variable | Default | Notes |
|---|---|---|
| `BESOCCER_API_KEY` | (required) | Server-side only. Never prefix it with `VITE_`, or it would be compiled into the client |
| `BESOCCER_BASE_URL` | `https://apiclient.besoccerapps.com/scripts/api/api.php` | |
| `PORT` | `4000` | |
| `DEFAULT_TZ` | `Europe/Madrid` | Used when a request doesn't send `tz` (the client always sends the browser's time zone) |
| `DEFAULT_LANG` | `en` | Sent as `lang` where the docs list it |
| `UPSTREAM_TIMEOUT_MS` | `10000` | Per upstream call |
| `RATE_LIMIT_PER_MIN` | `120` | Per client IP, on `/api/*` |
| `CLIENT_ORIGIN` | (empty) | Only needed if the client is served from a different origin; enables CORS for it |

## Deploying to Vercel

The repo is ready for Vercel as it is; no project settings need changing.

- `vercel.json` builds the client (`npm run build -w client`) and serves `client/dist` from Vercel's CDN,
  with the same security headers that helmet sends locally.
- `api/index.ts` runs the Express app as one serverless function. Every `/api/*` request is rewritten to it;
  every other path falls back to `index.html` (SPA routing).

Deploy with the CLI (`npx vercel`, then `npx vercel --prod`) or by importing the Git repository in the
Vercel dashboard. Either way, add **`BESOCCER_API_KEY`** under *Project → Settings → Environment Variables*
(and any optional variable from the table above), then redeploy. Without it, every `/api` call returns a
500 error that says the key is missing. `.vercelignore` keeps `.env` from being uploaded, and it is not
read on Vercel.

On Vercel the response cache and the rate limit are kept per function instance, not across all instances.

## Features

| Section | Route | Data |
|---|---|---|
| Overview | `/` | KPI tiles (live, today, finished, still to play), live matches, today's upcoming kick-offs, latest results, a standings snapshot and top scorers for your last-viewed league |
| Live scores | `/live` | All matches in play, grouped by competition; refreshes every 60 s |
| Fixtures | `/fixtures` | Date strip (−3 to +7 days) plus a date picker, a competition filter and All / Upcoming / Live / Results; filters are kept in the URL |
| Leagues | `/leagues/:id` | Standings with qualification and relegation colours and recent form, matches by round, and leaders (goals, assists, cards); season and phase selectors |
| Teams | `/teams`, `/teams/:id` | Team grid per league; team page with overview (form, league position chart, table excerpt, club info), squad, matches and season stats (W/D/L split, goals by 10-minute interval, squad profile) |
| Players | `/players`, `/players/:id` | Browse from league leaders or a team squad; the profile shows season totals, per-competition stats, positions, contract, market value and national-team caps |

Every data view handles loading (skeletons), errors (with retry and a separate "API key rejected"
message), empty results and stale data. When a refetch fails, the last good data stays on screen. The
layout uses a sidebar on desktop and a bottom tab bar on phones, and supports light and dark themes
(system, light or dark). It was checked at 375, 768 and 1440 px.

## Architecture

```
football-dashboard/
├─ shared/src/index.ts        DTO types shared by server and client (imported with `import type` only)
├─ server/
│  ├─ src/config.ts           zod-validated environment; exits if the key is missing
│  ├─ src/besoccer/
│  │  ├─ endpoints.ts         allowlist of `req` names the proxy may call, with documented cache TTLs
│  │  ├─ client.ts            HTTP client: adds key/format, timeout, error mapping, key removed from error text
│  │  ├─ cache.ts             in-memory TTL cache, merges identical in-flight requests, stale-if-error
│  │  └─ upstream.ts          cache + client
│  ├─ src/normalize/          raw BeSoccer JSON → shared DTOs (types, scores, statuses, times, images)
│  ├─ src/routes/             fixed REST routes with zod-validated parameters
│  ├─ src/app.ts              helmet (CSP), rate limit, access log, JSON errors, static client + SPA fallback
│  ├─ scripts/probe.ts        live structure check (see above)
│  └─ test/                   fixtures = the documented example responses; normaliser + supertest route tests
└─ client/src/
   ├─ lib/                    API client, TanStack Query hooks, formatting, match helpers, theme
   ├─ components/ui/          Card, Badge, Tabs, Select, DataTable, DateStrip, StatTile, Crest, states…
   ├─ components/…            match/, standings/, charts/, team/, player/, layout/, QueryState
   └─ pages/                  one file per route, lazy-loaded
```

### Proxy routes

All routes are `GET`, accept an optional `tz` (an IANA zone name; the client always sends it) and return
JSON. Errors use one envelope: `{ "error": { "code": "...", "message": "..." } }`.

| Route | BeSoccer `req` (level) | Notes |
|---|---|---|
| `/api/health` | `live_matches` (1) | Also confirms the key works |
| `/api/live/count` | `live_matches` (1) | Count only |
| `/api/matches?date=YYYY-MM-DD&competitions=1,2` | `matchsday` (1) | One local day; see [time zones](docs/API_NOTES.md#time-zones) |
| `/api/matches?live=1` | `matchsday&play=1` (1) | Matches in play |
| `/api/competitions` | `categories&filter=my_leagues` (1) | The competitions in your plan |
| `/api/competitions/:id?year=` | `competition_info` (1) + `seasons` (1) | Phases, rounds, available seasons |
| `/api/competitions/:id/standings?group=&year=` | `tables` (1) | |
| `/api/competitions/:id/matches?round=&group=&year=` | `matchs` (1) | One round |
| `/api/competitions/:id/teams` | `teams` (1) | |
| `/api/competitions/:id/leaders?year=&group=` | `league_stats` (2) | Goals, assists, yellow and red cards |
| `/api/teams/:id?year=` | `team_info` (2) + `team` (2) | Merged; either source alone is enough |
| `/api/teams/:id/matches?year=` | `matches_team` (2) | Grouped by competition |
| `/api/teams/:id/squad?category=&year=` | `team_squad` (2) | Per-player season stats |
| `/api/teams/:id/stats` | `team_complete_stats` (3) | |
| `/api/players/:id?year=` | `player` (3) + `player_detail_info` (3) | Merged |

Error codes: `BAD_REQUEST` (400), `NOT_FOUND` (404), `RATE_LIMITED` (429),
`UPSTREAM_UNAUTHORIZED` (502: key rejected or data not in your plan), `UPSTREAM_TIMEOUT` (504),
`UPSTREAM_RATE_LIMITED` (503), `UPSTREAM_ERROR` (502), `INTERNAL` (500).

Each response carries `X-Cache: HIT | MISS | STALE`. The proxy caches each upstream call for the time
the docs give for that endpoint, because the API won't return anything fresher within that window.
If BeSoccer fails, the proxy serves the last good copy for up to 10 minutes, except after an
authentication error.

### Security

- The key is read from `.env` on the server, added to upstream URLs there, and removed from access
  logs and error messages. `npm run build` followed by `grep -r "$BESOCCER_API_KEY" client/dist`
  should find nothing.
- The browser can only reach the fixed routes above. There is no generic pass-through, and every
  parameter is validated before any upstream call.
- helmet sets a strict Content-Security-Policy. Images are allowed only from the BeSoccer CDN
  (`https://*.resfu.com`), and the page script is external so no inline scripts are needed.
- `/api/*` is rate-limited per IP.
- `.env` is git-ignored; `.env.example` holds no secrets.

## API limitations

Summary below; details and evidence are in [docs/API_NOTES.md](docs/API_NOTES.md).

- **Key in the query string, no CORS.** The browser can't call the API directly, so the proxy is
  required.
- **Live data isn't real-time.** `live_matches` returns only a count. The live list comes from
  `matchsday&play=1`, which BeSoccer caches for about 90 s. There is no push or websocket feed, so the
  client polls every 60 s.
- **One day per `matchsday` call**, in Madrid time. A local day in another time zone spans two Madrid
  days, so the proxy may make two calls and filter the results.
- **Seasons:** only the current season and the two before it; `year` is the season's end year
  (2023 = 2022/23).
- **No search** for players or teams. Players are reached through league leaders or team squads.
- **Loose types:** numbers arrive as strings, unplayed scores are `"x"`, penalties use `99` for
  "none", colours have no `#`, and some text (statuses, roles, club history) stays in Spanish whatever
  `lang` is set to. The normalisers handle all of these.
- **Two kinds of team id:** the club id (`id`, `dteam1`) and the club's entry in one competition
  season (`id_comp`, `team1`). The dashboard uses club ids.
- **Undocumented behaviour:** rate limits, quotas, errors other than 401, and paging on `matchsday`.
  The doc examples date from 2023, so run `npm run probe` to confirm the shapes against your key.

## Testing

- `server/test/normalize.test.ts`: every normaliser against the documented example responses.
- `server/test/routes.test.ts`: supertest against the Express app with a fake upstream. It covers
  validation (400 before any upstream call), 404s, cache MISS→HIT, stale-on-error, 401→502 mapping,
  timeouts, key removal from errors, partial team data and time-zone day fetching.
- `client/src`: match helpers and the `QueryState` loading/error/empty/stale states.

## Project status

The MVP is complete and was tested end to end against a local replay of the documented example
responses: every route, light and dark themes, phone, tablet and desktop widths, and the key-rejected
state. **It has not yet run against the live API with a real key.** When `.env` is in place, run
`npm run probe` first. If a response shape differs from the 2023 examples, the fix belongs in
`server/src/normalize/` and its tests.
