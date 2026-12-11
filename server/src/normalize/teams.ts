import type {
  SquadPlayer,
  TeamCompetitionStats,
  TeamDetail,
  TeamFormEntry,
  TeamRecord,
  TeamSeasonStats,
  TeamSummary,
} from '@fd/shared';
import { utcToIso, wallClockToIso } from './time.js';
import {
  form,
  goals,
  hexColor,
  img,
  isRecord,
  num,
  numOr,
  records,
  role,
  str,
  upperCode,
  website,
  type Raw,
} from './util.js';

/** `req=teams` → teams of a competition. */
export function teamsFrom(raw: unknown): TeamSummary[] {
  const list = isRecord(raw) ? raw.team : raw;
  return records(list)
    .map((t) => ({
      id: str(t.id) ?? '',
      competitionTeamId: str(t.id_comp),
      name: str(t.nameShow) ?? str(t.nameShowTeam) ?? 'Unknown',
      fullName: str(t.fullName),
      abbr: str(t.short_name),
      shield: img(t.shield_big) ?? img(t.shield),
      color: hexColor(t.color1),
      countryCode: upperCode(t.countryCode),
    }))
    .filter((t) => t.id !== '')
    .sort((a, b) => a.name.localeCompare(b.name));
}

const teamRoot = (raw: unknown): Raw => (isRecord(raw) && isRecord(raw.team) ? raw.team : {});

function stadiumFrom(info: Raw, base: Raw): TeamDetail['stadium'] {
  const si = isRecord(info.stadium_info) ? info.stadium_info : {};
  const others = new Map(records(si.others).map((o) => [str(o.key) ?? '', o.value]));
  const name = str(si.stadium) ?? str(base.stadium);
  if (!name) return null;
  return {
    name,
    seats: num(others.get('seats')) ?? num(base.seats),
    image: img(si.img_stadium) ?? img(base.img_stadium),
    built: str(others.get('yearBuilt')) ?? str(base.yearBuilt),
    surface: str(others.get('grass')) ?? str(base.typefield),
    size: str(others.get('size')) ?? str(base.size),
    address: str(si.address) ?? str(base.address),
  };
}

function recentForm(info: Raw, sourceTz: string): TeamFormEntry[] {
  return records(info.streak).map((s) => {
    const venue = str(s.place) === 'visitor' ? 'away' : 'home';
    const result = form(s.streak)[0] ?? null;
    return {
      matchId: str(s.id) ?? '',
      kickoff: utcToIso(s.date_utc) ?? wallClockToIso(s.shedule, sourceTz),
      competition: str(s.category),
      venue,
      opponent: {
        id: str(s.vs_id),
        name: str(s.vs_name) ?? 'Unknown',
        abbr: venue === 'home' ? str(s.visitor_abbr) : str(s.local_abbr),
        shield: img(s.vs_shield),
      },
      score: { home: goals(s.r1), away: goals(s.r2) },
      result,
    };
  });
}

/**
 * `req=team_info` (primary) merged with `req=team` (stadium, colours, website,
 * competitions). Either may be missing; returns null when both are empty.
 */
export function teamDetailFrom(infoRaw: unknown, baseRaw: unknown, sourceTz: string): TeamDetail | null {
  const info = teamRoot(infoRaw);
  const base = teamRoot(baseRaw);
  const id = str(info.id) ?? str(base.id);
  if (!id) return null;

  const cat = isRecord(info.category) ? info.category : isRecord(base.category) ? base.category : null;
  const progression = isRecord(info.table_progression) ? info.table_progression : null;
  const social = records(info.social_networks).map((s) => str(s.link) ?? str(s.site)).find(Boolean);

  const competitions = records(base.competitions).map((c) => ({
    id: str(c.id) ?? '',
    name: str(c.name) ?? 'Unknown',
    logo: img(c.logo),
    year: str(c.year),
  }));
  const competitionsFromLinks = records(info.competitions_links).map((c) => ({
    id: str(c.id) ?? '',
    name: str(c.title) ?? 'Unknown',
    logo: img(c.img),
    year: str(c.year),
  }));

  return {
    id,
    name: str(info.name_show) ?? str(base.nameShow) ?? 'Unknown',
    fullName: str(info.full_name) ?? str(base.fullName),
    abbr: str(info.short_name) ?? str(base.short_name),
    shield: img(info.shield) ?? img(base.shield),
    countryCode: upperCode(info.country_code) ?? upperCode(base.CountryCode),
    country: str(info.name) ?? str(base.Name),
    flag: img(base.team_flag) ?? (cat ? img(cat.flag) : null),
    founded: str(info.year_foundation) ?? str(base.yearFoundation),
    city: str(info.city) ?? str(base.city),
    coach: str(info.manager_now) ?? str(base.managerNow),
    chairman: str(info.chairman) ?? str(base.presidentNow) ?? str(base.chairman),
    website: website(base.website) ?? website(social),
    colors: [hexColor(base.color1), hexColor(base.color2)].filter((c): c is string => c !== null),
    stadium: stadiumFrom(info, base),
    coreCompetition: cat
      ? {
          id: str(cat.category_id) ?? '',
          leagueId: str(cat.league_id),
          name: str(cat.cat_name_en) ?? str(cat.cat_name) ?? 'Unknown',
          logo: img(cat.logo) ?? img(cat.league_logo),
          year: str(cat.year),
          season: str(cat.season),
          currentRound: num(cat.current_round),
          totalTeams: num(cat.total_teams),
          status: str(cat.status),
        }
      : null,
    competitions: (competitions.length ? competitions : competitionsFromLinks).filter((c) => c.id !== ''),
    tableSnippet: records(info.table)
      .map((r) => ({
        position: numOr(r.pos, 0),
        team: { id: str(r.teamId), name: str(r.team) ?? 'Unknown', abbr: null, shield: img(r.shield) },
        points: numOr(r.points, 0),
        wins: numOr(r.wins, 0),
        draws: numOr(r.draws, 0),
        losses: numOr(r.losses, 0),
        goalsFor: numOr(r.gf, 0),
        goalsAgainst: numOr(r.ga, 0),
        mark: num(r.mark),
      }))
      .sort((a, b) => a.position - b.position),
    progression: progression ? progressionFrom(progression) : null,
    recentForm: recentForm(info, sourceTz),
  };
}

/**
 * `table_progression` lists every round of the season. Rounds not played yet carry a
 * placeholder position of `max_range + 1` (21 in a 20-team league), so they are dropped
 * along with anything past `current_round`.
 */
function progressionFrom(raw: Raw): NonNullable<TeamDetail['progression']> {
  const currentRound = num(raw.current_round);
  const maxPosition = numOr(raw.max_range, 20);
  return {
    currentRound,
    totalRounds: num(raw.total_round),
    minPosition: numOr(raw.min_range, 1),
    maxPosition,
    points: records(raw.progression)
      .map((p) => ({ round: num(p.round), position: num(p.position), mark: num(p.mark) }))
      .filter(
        (p): p is { round: number; position: number; mark: number | null } =>
          p.round !== null &&
          p.position !== null &&
          p.position > 0 &&
          p.position <= maxPosition &&
          (currentRound === null || p.round <= currentRound),
      )
      .sort((a, b) => a.round - b.round),
  };
}

/** `req=team_squad` → squad with per-player season stats. */
export function squadFrom(raw: unknown): SquadPlayer[] {
  const list = isRecord(raw) ? raw.players : raw;
  const ROLE_ORDER = { GK: 0, DEF: 1, MID: 2, FWD: 3 } as const;
  return records(list)
    .map((p) => ({
      id: str(p.id) ?? '',
      name: str(p.nick) ?? 'Unknown',
      countryCode: upperCode(p.CountryCode),
      role: role(p.role),
      number: str(p.squadNumber),
      age: num(p.age),
      height: num(p.height),
      weight: num(p.weight),
      image: img(p.image),
      appearances: numOr(p.matched, 0),
      starts: numOr(p.lineup, 0),
      minutes: numOr(p.minutes, 0),
      goals: numOr(p.goals, 0),
      assists: numOr(p.assists, 0),
      yellowCards: numOr(p.ycards, 0),
      redCards: numOr(p.rcards, 0),
      goalsConceded: numOr(p.goals_conceded, 0),
    }))
    .filter((p) => p.id !== '')
    .sort(
      (a, b) =>
        (a.role ? ROLE_ORDER[a.role] : 9) - (b.role ? ROLE_ORDER[b.role] : 9) ||
        (num(a.number) ?? 999) - (num(b.number) ?? 999),
    );
}

const record = (played: unknown, won: unknown, drawn: unknown, lost: unknown): TeamRecord => {
  const w = numOr(won, 0);
  const d = numOr(drawn, 0);
  const l = numOr(lost, 0);
  return { played: num(played) ?? w + d + l, won: w, drawn: d, lost: l };
};

/** `req=team_complete_stats` → season statistics. */
export function teamStatsFrom(raw: unknown): TeamSeasonStats | null {
  const league = isRecord(raw) && isRecord(raw.league) ? raw.league : null;
  if (!league) return null;

  const competitions: TeamCompetitionStats[] = records(league.leagues).map((l) => {
    const s = isRecord(l.stats) ? l.stats : {};
    return {
      id: str(l.id) ?? '',
      name: str(l.name) ?? 'Unknown',
      logo: img(l.shield),
      year: str(l.year),
      points: num(s.pt),
      overall: record(s.pj, s.pv, s.pe, s.pd),
      home: record(s.pjl, s.lv, s.le, s.ld),
      away: record(s.pjv, s.vv, s.ve, s.vd),
      remaining: num(s.psj),
      winPct: num(s['%v']),
      drawPct: num(s['%e']),
      lossPct: num(s['%d']),
    };
  });

  const goalsRaw = isRecord(league.goals) ? league.goals : {};
  const goalsByInterval = Object.entries(goalsRaw)
    .map(([k, v]) => ({ to: Number(k), goals: num(v) }))
    .filter((g): g is { to: number; goals: number } => Number.isFinite(g.to) && g.goals !== null)
    .sort((a, b) => a.to - b.to)
    .map((g, i, all) => {
      const from = i === 0 ? 0 : (all[i - 1]?.to ?? g.to - 10);
      return { label: `${from}-${g.to}'`, from, to: g.to, goals: g.goals };
    });

  const body = isRecord(league.stats_body) ? league.stats_body : null;
  return {
    competitions: competitions.filter((c) => c.id !== ''),
    goalsByInterval,
    totalGoals: num(goalsRaw.total),
    positionByRound: records(league.tables)
      .map((t) => ({ round: num(t.round), position: num(t.position), points: num(t.points) }))
      .filter((t): t is { round: number; position: number; points: number | null } =>
        t.round !== null && t.position !== null,
      )
      .sort((a, b) => a.round - b.round),
    body: body
      ? {
          avgHeight: num(body.height_t),
          leagueAvgHeight: num(body.height_l),
          avgWeight: num(body.weight_t),
          leagueAvgWeight: num(body.weight_l),
          avgAge: num(body.age_t),
          leagueAvgAge: num(body.age_l),
        }
      : null,
  };
}
