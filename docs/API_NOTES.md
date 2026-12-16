# BeSoccer API: notes and limitations

Source: the public Postman collection at
https://documenter.getpostman.com/view/6414020/2s93JwM1t4 ("Apiclient", English and Spanish folders).
Everything below comes from that collection's requests, descriptions and example responses, unless it is
marked **verified live** or **inferred**. The example responses date from the 2022/23 season. Copies
used as test fixtures are in `server/test/fixtures/`.

## Access

- **One endpoint:** `GET https://apiclient.besoccerapps.com/scripts/api/api.php`. The operation is
  chosen with `req=<name>`.
- **Common parameters:** `key` (required), `format=json`, `req`, plus per-endpoint `tz`, `lang` and
  `year`. `year` is the **end year** of the season (`2023` = 2022/23). Leaving it out means the
  current season.
- **Auth:** the `key` query parameter only; there is no header auth. **Verified live:** a missing or
  wrong key returns HTTP 401 with
  `{"error":"Unauthorized","message":"Invalid or missing API key."}`.
- **No CORS headers (verified live).** Browsers can't call the API directly, so the dashboard uses a
  server-side proxy. That also keeps the key out of the browser, which matters because the key sits
  in the URL.
- **Plan levels:** endpoints are grouped into levels 1–3. The key used for this project covers all
  three. Calling an endpoint outside your plan isn't documented. The proxy treats any `error` field
  mentioning authorisation or permission like a 401 (`UPSTREAM_UNAUTHORIZED`).
- **Caching:** each endpoint documents a "request cache" time. Asking more often returns the same
  data, so the proxy caches for the same time.
- **Not documented:** rate limits, quotas, error formats other than the 401, and response time
  guarantees.

## Endpoint inventory

✅ = used by the dashboard, with the documented cache time. Others are available for later work.

### Level 1

| `req` | Purpose | Used |
|---|---|---|
| `categories` | Competitions; `filter=my_leagues` = the ones in your plan | ✅ 120 s |
| `competition_info` | Competition phases, rounds, team count | ✅ 300 s |
| `seasons` | Seasons available for a competition | ✅ 3600 s |
| `tables` | Standings, with form, qualification marks and legends | ✅ 60 s |
| `teams` | Teams in a competition | ✅ 60 s |
| `live_matches` | Number of matches in play (**count only**) | ✅ 120 s |
| `matchsday` | Matches of one day; `play=1` = only live; filters `competitions`, `teams`, `top`, `init`/`limit` | ✅ 90 s |
| `matchs` | Matches of one competition round | ✅ 60 s |
| `league_status`, `data_competitions`, `countries_competitions`, `competitions`, `competition`, `competition_playoffs`, `verify_datetime` | Competition status/detail variants, competitions by continent, top competitions, knockout bracket, changed kick-off times | – |

### Level 2

| `req` | Purpose | Used |
|---|---|---|
| `team` | Team detail (stadium, colours, competitions) | ✅ 600 s |
| `team_info` | Team info: coach, table excerpt, league-position progression, recent form | ✅ 300 s |
| `team_squad` | Squad with per-player season stats | ✅ (cache not documented; 600 s used) |
| `matches_team` | A team's matches, grouped by competition | ✅ 3600 s |
| `match` | Match detail: score, events (goals, cards, subs), line-ups, referee, coaches | ✅ 30 s |
| `league_stats` | Competition leaders: goals, assists, yellow and red cards | ✅ 300 s |
| `live`, `match_lineups` | Live commentary, line-ups (`match` already includes the line-ups) | – |
| `matchs_month`, `agenda`, `live_results_today`, `matchsday_watch`, `tv_channel_matches` | Other match listings | – |
| `transfer_market`, `player_transfers_history`, `competition_summary`, `competition_referees`, `crosses`, `quiniela`, `quinigol`, `get_teams`, `team_competitions`, `team_players`, `get_players_club` | Transfers, summaries, referees, knockout pairings, Spanish pools, lookups | – |

### Level 3

| `req` | Purpose | Used |
|---|---|---|
| `team_complete_stats` | Season record (home/away), goals by 10-minute interval, squad averages | ✅ 1800 s |
| `player` | Player profile and per-competition season stats | ✅ 600 s |
| `player_detail_info` | Positions, contract, market value, national-team record | ✅ 600 s |
| `all_stats_team`, `team_players_stats`, `players_compare`, `historical_players_team`, `player_injuries`, `player_matches`, `player_matches_st`, `player_palmares_st`, `player_seasons`, `player_teams_seasons`, `player_trajectory`, `players_status`, `transfer_leagues`, `match_history`, `teams_history` | Advanced stats, comparisons, history, injuries, honours | – |
| "Coaching career" | Listed in the collection with no request URL | – |

### Requirements → endpoints

| Requirement | Endpoints |
|---|---|
| Live scores | `matchsday&play=1` (list), `live_matches` (count), `match` (events and line-ups of one match) |
| Upcoming fixtures | `matchsday&date=` (by day), `matchs` (by round), `matches_team` (by team) |
| Match results | Same as fixtures, with status `1` (finished) |
| League standings | `tables` (+ `competition_info` for phases, `seasons` for past seasons) |
| Team information | `teams`, `team`, `team_info`, `team_squad`, `matches_team` |
| Team statistics | `team_complete_stats` |
| Player statistics | `league_stats` (leaders), `team_squad` (per squad), `player` + `player_detail_info` (profile) |

## Data conventions and quirks

| Topic | Behaviour | How the dashboard handles it |
|---|---|---|
| Match status | `-1` scheduled, `0` live, `1` finished, `2` postponed, `3` extra time, `4` penalties, `5` half-time. Sent as a number by some endpoints and a string by others | Normalised to an enum; live = 0/3/4/5 |
| Numbers | Most numeric fields arrive as strings | Parsed; invalid values become `null` |
| Unplayed scores | `"x"` or `"x-x"` | `null` score |
| Penalties | `99` (and sometimes `0-0`) mean "no shoot-out" | `null` |
| Winner | `winner` holds a *competition-team* id, not the club id | Computed from the score and penalties instead, and only for finished matches |
| Team ids | Club id (`id`, `dteam1`) and competition-season team id (`id_comp`, `team1`) | Club ids everywhere |
| Standings legend | `legends[].legend[].pos` is the **mark id** used by rows' `mark`, not a table position | Mapped mark → legend title; colours chosen by the client |
| Colours | Hex without `#` | `#` added and lowercased |
| Leaders | The `league_stats` category key is spelled `asists` | Mapped to `assists` |
| Position progression | `team_info.table_progression` lists every round of the season. Unplayed rounds have position `max_range + 1` (21 in a 20-team league) | Rounds past `current_round` or outside 1…`max_range` are dropped |
| Language | Some text stays Spanish whatever `lang` is: competition status ("Jornada 26/38"), role names, club history | The client writes its own labels and relative times |
| Images | Hotlinked from `*.resfu.com` (club websites in `team`/`team_info` use `http:`) | Image URLs forced to `https:` as a precaution, allowed by the CSP, with an initials fallback if the image fails |
| Deprecated fields | Many fields are marked DEPRECATED in the docs | Not used |

## Match events: when they arrive (verified live)

`match` returns `events` grouped as `goals`, `cards`, `changes` (subs) and `others`. Each event has an
`action_type` code (the `ic` codes documented under `live`), `minute`, `period` (half), `team`
(`local`/`visitor`) and `created_at`, a timestamp with no time zone. The dashboard keeps goals, penalties,
own goals, missed penalties, cards and subs, and drops the other codes.

Checked on five Tercera Federación group 5 matches (round 15, 12–13 Dec 2026):

- **Cards and substitutions** carry one shared `created_at` per match, later than full time. The delay
  was about 15–55 minutes if `created_at` is Madrid time, or 75–115 minutes if it is UTC. Which one is
  **unverified**, so the dashboard only says "usually within two hours of full time".
- **Goals** sometimes have an earlier `created_at`, from during the match but well after the goal
  (Atlètic Lleida–Tona, Badalona–Grama: 30–50 minutes late in Madrid time, 90–110 in UTC), and
  sometimes only the post-match one (L'Hospitalet–Vilassar).
- **Not proven:** that nothing was available during play. The post-match batch may replace earlier
  entries: the dashboard showed L'Hospitalet–Vilassar at 0–1 in the 40th minute, but `match` lists the
  goal at 50'. Querying `match` during a live game would settle this and the time zone.
- **No live commentary**: `hasComments` is false for every match checked, so `live` has nothing for this
  league.

So while a lower-league match is live, the score and minute are often the only live data. The match page
says so, and keeps refreshing for 4 hours after kick-off so the batch shows up without a reload.
`info_minute_match` gives the real start and end time of each half in UTC.

## Time zones

- `matchsday` doesn't document a `tz` parameter. Its example responses use Spanish kick-off times,
  so dates and times are **inferred** to be `Europe/Madrid`.
- A user's local day can span two Madrid days (Tokyo, for example). The proxy works out which Madrid
  dates overlap the requested local day, fetches each one, removes duplicates, and keeps only matches
  whose kick-off falls inside that local day. Matches without a kick-off time are kept by their Madrid
  date.
- Endpoints that do document `tz` (`matchs`, `matches_team`, `team`, …) get the browser's time zone.
  The normalisers convert all kick-offs to UTC ISO strings, and the client formats them locally.

## Paging

The `matchsday` example returns 40 matches while its own summary counts 240, so results appear to be
paged with `init`/`limit`. The proxy requests pages of 100 (up to 10 pages). It stops when a page is
short (fewer than 20 items) or adds nothing new. The real page size is **unverified**; the probe
reports it.

## Probe

`npm run probe` (needs `.env`) calls each endpoint above once with your key. It saves the raw
responses to `server/probe-output/` (git-ignored) and prints, per endpoint, any keys missing from or
added to the documented example. It also checks:

1. whether `matchsday` honours `tz` (same date requested as UTC and as `Asia/Tokyo`);
2. whether `matchsday` accepts `limit=1000` or caps the page size;
3. sample competition, team and player ids taken from your own `my_leagues`, so plan-restricted data
   shows up.

**Status: not yet run.** No key was available while this was built. Run the probe before relying on
the time-zone and paging assumptions above. If shapes differ, update `server/src/normalize/` and the
fixtures together.

## Not built yet (possible next steps)

- Live commentary (`live`); not available for the leagues in the current plan.
- Player injuries, transfers and career (`player_injuries`, `player_transfers_history`,
  `player_trajectory`).
- Knockout brackets (`competition_playoffs`, `crosses`).
- A shared cache (e.g. Redis) if more than one server instance is deployed; the current cache is per
  process.
