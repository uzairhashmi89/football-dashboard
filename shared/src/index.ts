/**
 * Clean data shapes returned by the proxy (`/api/*`) and consumed by the client.
 *
 * The BeSoccer API returns most numbers as strings, uses "x" for unplayed scores and
 * mixes several naming styles. The server normalises those raw responses into the
 * types below so the client never has to deal with the upstream quirks.
 *
 * This package only contains types: always import it with `import type`.
 */

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'UPSTREAM_UNAUTHORIZED'
  | 'UPSTREAM_TIMEOUT'
  | 'UPSTREAM_RATE_LIMITED'
  | 'UPSTREAM_ERROR'
  | 'INTERNAL';

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string };
}

// ---------------------------------------------------------------------------
// Shared building blocks
// ---------------------------------------------------------------------------

/** A club (the BeSoccer "team id", e.g. 486 = Real Betis). */
export interface TeamRef {
  id: string | null;
  name: string;
  abbr: string | null;
  shield: string | null;
}

export interface CompetitionRef {
  /** Competition (category) id, e.g. 1 = LaLiga. */
  id: string | null;
  /** League id: one competition in one season (e.g. 67669 = LaLiga 22/23). */
  leagueId: string | null;
  name: string;
  logo: string | null;
  flag: string | null;
}

export type PlayerRole = 'GK' | 'DEF' | 'MID' | 'FWD';

// ---------------------------------------------------------------------------
// Matches
// ---------------------------------------------------------------------------

/** Upstream status codes: -1 not started, 0 live, 1 finished, 2 postponed, 3 extra time, 4 penalties, 5 half-time. */
export type MatchStatus =
  | 'scheduled'
  | 'live'
  | 'halftime'
  | 'extra_time'
  | 'penalties'
  | 'finished'
  | 'postponed'
  | 'unknown';

export interface Channel {
  id: string;
  name: string;
  image: string | null;
}

export interface Match {
  id: string;
  year: string | null;
  round: string | null;
  competition: CompetitionRef;
  /** Kick-off instant in ISO 8601 (UTC). When `hasTime` is false only the date part is meaningful. */
  kickoff: string | null;
  hasTime: boolean;
  status: MatchStatus;
  /** Raw upstream status code, kept for debugging. */
  statusCode: number | null;
  /** Minute shown while the match is live (e.g. "67"). */
  liveMinute: string | null;
  home: TeamRef;
  away: TeamRef;
  score: { home: number | null; away: number | null };
  penalties: { home: number; away: number } | null;
  winner: 'home' | 'away' | 'draw' | null;
  stadium: string | null;
  channels: Channel[];
  /** Upstream "coefficient of importance" (higher = more important), when provided. */
  importance: number | null;
}

export interface MatchesResponse {
  date: string | null;
  matches: Match[];
}

/** Match events the dashboard shows (other upstream action codes are dropped). */
export type MatchEventKind =
  | 'goal'
  | 'penalty_goal'
  | 'own_goal'
  | 'penalty_missed'
  | 'yellow_card'
  | 'second_yellow'
  | 'red_card'
  | 'sub_in'
  | 'sub_out';

export interface MatchEvent {
  id: string;
  /** Match minute as reported upstream (e.g. 91 for stoppage time). */
  minute: number | null;
  /** 1 = first half, 2 = second half, 3/4 = extra time. */
  period: number | null;
  kind: MatchEventKind;
  side: 'home' | 'away';
  player: { id: string | null; name: string; image: string | null };
}

export interface LineupPlayer {
  id: string | null;
  name: string;
  number: string | null;
  role: PlayerRole | null;
  image: string | null;
  goals: number;
  yellows: number;
  reds: number;
}

/**
 * One match with its timeline and line-ups (`req=match`). Lower leagues often
 * get their events only after full time, so `events` can be empty while live.
 */
export interface MatchDetail extends Match {
  referee: string | null;
  coaches: { home: string | null; away: string | null };
  events: MatchEvent[];
  /** Starting XIs; null when the line-ups have not been published. */
  lineups: { home: LineupPlayer[]; away: LineupPlayer[] } | null;
}

export interface LiveCount {
  total: number;
}

export interface HealthResponse {
  ok: boolean;
  liveCount: number | null;
  time: string;
}

// ---------------------------------------------------------------------------
// Competitions
// ---------------------------------------------------------------------------

export interface Competition {
  id: string;
  leagueId: string | null;
  name: string;
  shortName: string;
  logo: string | null;
  flag: string | null;
  country: string | null;
  continent: string | null;
  year: string | null;
  currentRound: number | null;
  totalRounds: number | null;
  totalGroups: number;
  groupCode: string | null;
  isPlayoff: boolean;
  ended: boolean;
  startDate: string | null;
  endDate: string | null;
  order: number;
}

export interface CompetitionPhase {
  group: string;
  type: string | null;
  name: string | null;
  currentRound: number | null;
  totalRounds: number | null;
  totalTeams: number | null;
  isCurrent: boolean;
}

export interface Season {
  /** Season end year, e.g. "2023" for 2022/23. */
  year: string;
  title: string;
}

export interface CompetitionDetail {
  id: string;
  name: string;
  year: string | null;
  logo: string | null;
  flag: string | null;
  phases: CompetitionPhase[];
  seasons: Season[];
}

// ---------------------------------------------------------------------------
// Standings
// ---------------------------------------------------------------------------

export type FormResult = 'w' | 'd' | 'l';

export interface StandingRow {
  position: number;
  team: TeamRef & { countryCode: string | null };
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: FormResult[];
  /** Legend mark (matches `StandingsLegend.mark`), null when the position has no special meaning. */
  mark: number | null;
  direction: 'up' | 'down' | null;
}

export interface StandingsGroup {
  group: string;
  name: string | null;
  rows: StandingRow[];
}

export interface StandingsLegend {
  mark: number;
  title: string;
  /** Upstream CSS class hint, e.g. "cha" (Champions League) or "desc" (relegation). */
  className: string | null;
}

export interface Standings {
  type: string | null;
  groups: StandingsGroup[];
  legend: StandingsLegend[];
}

// ---------------------------------------------------------------------------
// Leaders (top scorers etc.)
// ---------------------------------------------------------------------------

export type LeaderCategory = 'goals' | 'assists' | 'yellow_cards' | 'red_cards';

export interface LeaderEntry {
  player: {
    id: string;
    name: string;
    fullName: string | null;
    image: string | null;
    countryCode: string | null;
    role: PlayerRole | null;
  };
  team: TeamRef;
  value: number;
}

export type Leaders = Record<LeaderCategory, LeaderEntry[]>;

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

export interface TeamSummary {
  id: string;
  /** Team id for this competition and season (BeSoccer `id_comp`). */
  competitionTeamId: string | null;
  name: string;
  fullName: string | null;
  abbr: string | null;
  shield: string | null;
  color: string | null;
  countryCode: string | null;
}

export interface TeamFormEntry {
  matchId: string;
  kickoff: string | null;
  competition: string | null;
  venue: 'home' | 'away';
  opponent: TeamRef;
  score: { home: number | null; away: number | null };
  result: FormResult | null;
}

export interface TeamDetail {
  id: string;
  name: string;
  fullName: string | null;
  abbr: string | null;
  shield: string | null;
  countryCode: string | null;
  country: string | null;
  flag: string | null;
  founded: string | null;
  city: string | null;
  coach: string | null;
  chairman: string | null;
  website: string | null;
  colors: string[];
  stadium: {
    name: string;
    seats: number | null;
    image: string | null;
    built: string | null;
    surface: string | null;
    size: string | null;
    address: string | null;
  } | null;
  coreCompetition: {
    id: string;
    leagueId: string | null;
    name: string;
    logo: string | null;
    year: string | null;
    season: string | null;
    currentRound: number | null;
    totalTeams: number | null;
    status: string | null;
  } | null;
  competitions: { id: string; name: string; logo: string | null; year: string | null }[];
  /** Rows of the league table around this team. */
  tableSnippet: {
    position: number;
    team: TeamRef;
    points: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    mark: number | null;
  }[];
  progression: {
    currentRound: number | null;
    totalRounds: number | null;
    minPosition: number;
    maxPosition: number;
    points: { round: number; position: number; mark: number | null }[];
  } | null;
  recentForm: TeamFormEntry[];
}

export interface TeamMatchesGroup {
  competition: CompetitionRef & { year: string | null; position: number | null };
  matches: Match[];
}

export interface SquadPlayer {
  id: string;
  name: string;
  countryCode: string | null;
  role: PlayerRole | null;
  number: string | null;
  age: number | null;
  height: number | null;
  weight: number | null;
  image: string | null;
  appearances: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  goalsConceded: number;
}

export interface TeamRecord {
  played: number;
  won: number;
  drawn: number;
  lost: number;
}

export interface TeamCompetitionStats {
  id: string;
  name: string;
  logo: string | null;
  year: string | null;
  points: number | null;
  overall: TeamRecord;
  home: TeamRecord;
  away: TeamRecord;
  remaining: number | null;
  winPct: number | null;
  drawPct: number | null;
  lossPct: number | null;
}

export interface TeamSeasonStats {
  competitions: TeamCompetitionStats[];
  /** Goals scored by 10-minute window ("0-10", "10-20" ...). */
  goalsByInterval: { label: string; from: number; to: number; goals: number }[];
  totalGoals: number | null;
  positionByRound: { round: number; position: number; points: number | null }[];
  body: {
    avgHeight: number | null;
    leagueAvgHeight: number | null;
    avgWeight: number | null;
    leagueAvgWeight: number | null;
    avgAge: number | null;
    leagueAvgAge: number | null;
  } | null;
}

// ---------------------------------------------------------------------------
// Players
// ---------------------------------------------------------------------------

export interface PlayerSeasonStats {
  year: string | null;
  competition: { id: string | null; name: string; logo: string | null };
  team: TeamRef;
  appearances: number;
  starts: number;
  benched: number;
  minutes: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  goalsConceded: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  age: number | null;
  birthdate: string | null;
  birthplace: string | null;
  countryCode: string | null;
  flag: string | null;
  height: number | null;
  weight: number | null;
  foot: 'right' | 'left' | 'both' | null;
  role: PlayerRole | null;
  avatar: string | null;
  squadNumber: string | null;
  positions: { code: string; pct: number | null }[];
  contract: { start: string | null; end: string | null } | null;
  /** BeSoccer market value estimate in millions of euros. */
  marketValueM: number | null;
  team: TeamRef | null;
  competition: { name: string; logo: string | null } | null;
  national: { caps: number | null; goals: number | null; debut: string | null; countryCode: string | null } | null;
  seasonStats: PlayerSeasonStats[];
}
