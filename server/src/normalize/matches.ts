import type { Channel, CompetitionRef, LiveCount, Match, MatchStatus, TeamMatchesGroup, TeamRef } from '@fd/shared';
import { utcToIso, wallClockToIso } from './time.js';
import {
  bool,
  goals,
  img,
  isRecord,
  matchStatus,
  num,
  parseResult,
  penalties,
  records,
  str,
  type Raw,
} from './util.js';

const NOT_PLAYED: MatchStatus[] = ['scheduled', 'postponed', 'unknown'];

function winnerOf(
  status: MatchStatus,
  home: number | null,
  away: number | null,
  pens: Match['penalties'],
): Match['winner'] {
  if (status !== 'finished' || home === null || away === null) return null;
  if (home !== away) return home > away ? 'home' : 'away';
  if (pens && pens.home !== pens.away) return pens.home > pens.away ? 'home' : 'away';
  return 'draw';
}

function channels(v: unknown): Channel[] {
  return records(v)
    .map((c) => ({ id: str(c.id) ?? '', name: str(c.name) ?? '', image: img(c.image) }))
    .filter((c) => c.name !== '');
}

function team(id: unknown, name: unknown, abbr: unknown, shield: unknown): TeamRef {
  return { id: str(id), name: str(name) ?? 'TBD', abbr: str(abbr), shield: img(shield) };
}

interface MatchParts {
  id: unknown;
  year: unknown;
  round: unknown;
  competition: CompetitionRef;
  kickoff: string | null;
  noHour: unknown;
  status: unknown;
  liveMinute: unknown;
  home: TeamRef;
  away: TeamRef;
  homeGoals: number | null;
  awayGoals: number | null;
  pen1: unknown;
  pen2: unknown;
  stadium: unknown;
  channels: unknown;
  coef?: unknown;
}

function build(p: MatchParts): Match {
  const { status, statusCode } = matchStatus(p.status);
  const played = !NOT_PLAYED.includes(status);
  const home = played ? p.homeGoals : null;
  const away = played ? p.awayGoals : null;
  const pens = penalties(p.pen1, p.pen2);
  const live = status === 'live' || status === 'extra_time' || status === 'penalties' || status === 'halftime';
  return {
    id: str(p.id) ?? '',
    year: str(p.year),
    round: str(p.round),
    competition: p.competition,
    kickoff: p.kickoff,
    hasTime: !bool(p.noHour),
    status,
    statusCode,
    liveMinute: live ? str(p.liveMinute) : null,
    home: p.home,
    away: p.away,
    score: { home, away },
    penalties: pens,
    winner: winnerOf(status, home, away, pens),
    stadium: str(p.stadium),
    channels: channels(p.channels),
    importance: num(p.coef),
  };
}

function competitionName(name: unknown, extra: unknown): string {
  const base = str(name) ?? 'Unknown competition';
  const suffix = str(extra);
  return suffix ? `${base} · ${suffix}` : base;
}

/** One item of `req=matchsday` (also `matchsday_watch`). Times are wall-clock in `sourceTz`. */
export function matchFromDay(m: Raw, sourceTz: string): Match {
  const [homeGoals, awayGoals] = parseResult(m.result);
  return build({
    id: m.id,
    year: m.year,
    round: m.round,
    competition: {
      id: str(m.category_id),
      leagueId: str(m.league_id),
      name: competitionName(m.competition_name, m.extraName),
      logo: img(m.logo),
      flag: img(m.cflag),
    },
    kickoff: wallClockToIso(m.date, sourceTz, m.hour, m.minute),
    noHour: m.no_hour,
    status: m.status,
    liveMinute: m.live_minute,
    home: team(m.dteam1, m.local, m.local_abbr, m.local_shield),
    away: team(m.dteam2, m.visitor, m.visitor_abbr, m.visitor_shield),
    homeGoals,
    awayGoals,
    pen1: m.penaltis1,
    pen2: m.penaltis2,
    stadium: null,
    channels: m.channels,
    coef: m.coef,
  });
}

/** One item of `req=matchs` (matches of a competition round). */
export function matchFromLeague(m: Raw, sourceTz: string): Match {
  const [rh, ra] = parseResult(m.result);
  return build({
    id: m.id,
    year: m.year,
    round: m.round,
    competition: {
      id: str(m.competition_id),
      leagueId: str(m.league_id),
      name: competitionName(m.competition_name, m.extraName),
      logo: null,
      flag: null,
    },
    kickoff: wallClockToIso(m.schedule ?? m.date, sourceTz, m.hour, m.minute),
    noHour: m.no_hour,
    status: m.status,
    liveMinute: m.live_minute,
    home: team(m.dteam1, m.local, m.local_abbr, m.local_shield),
    away: team(m.dteam2, m.visitor, m.visitor_abbr, m.visitor_shield),
    homeGoals: goals(m.local_goals) ?? rh,
    awayGoals: goals(m.visitor_goals) ?? ra,
    pen1: m.penaltis1,
    pen2: m.penaltis2,
    stadium: m.stadium,
    channels: m.channels,
    coef: m.coef,
  });
}

/** One item of `req=matches_team` (`matches[].matches[]`). */
export function matchFromTeam(m: Raw, competition: CompetitionRef, sourceTz: string): Match {
  const [rh, ra] = parseResult(m.result);
  const stadium = isRecord(m.stadium) ? m.stadium.stadium : m.stadium;
  return build({
    id: m.id,
    year: m.year,
    round: m.round,
    competition,
    kickoff: wallClockToIso(m.shedule ?? m.schedule ?? m.date, sourceTz, m.hour, m.minute),
    noHour: m.no_hour,
    status: m.status,
    liveMinute: m.live_minute ?? m.mminute,
    home: team(m.t1_id, m.t1_name, m.short_name1, m.t1_shield),
    away: team(m.t2_id, m.t2_name, m.short_name2, m.t2_shield),
    homeGoals: goals(m.r1) ?? rh,
    awayGoals: goals(m.r2) ?? ra,
    pen1: m.penaltis1,
    pen2: m.penaltis2,
    stadium,
    channels: m.channels,
  });
}

/** The match part of `req=match` (detail). `schedule_utc` is UTC; `schedule` is wall-clock in `sourceTz`. */
export function matchFromDetail(m: Raw, sourceTz: string): Match {
  const [rh, ra] = parseResult(m.result);
  const stadium = isRecord(m.stadium) ? m.stadium.stadium : m.stadium;
  const infoMinute = isRecord(m.info_minute) ? m.info_minute.minute : null;
  return build({
    id: m.id,
    year: m.year,
    round: m.round,
    competition: {
      id: str(m.category_id ?? m.categoryId),
      leagueId: str(m.league_id),
      name: competitionName(m.league, m.extraName),
      logo: img(m.competition_logo),
      flag: null,
    },
    kickoff: utcToIso(m.schedule_utc) ?? wallClockToIso(m.schedule ?? m.date, sourceTz, m.hour, m.minute),
    noHour: m.no_hour,
    status: m.status,
    liveMinute: str(m.live_minute) ?? infoMinute,
    home: team(m.datateam1, m.local, m.local_abbr, m.local_shield),
    away: team(m.datateam2, m.visitor, m.visitor_abbr, m.visitor_shield),
    homeGoals: goals(m.local_goals) ?? rh,
    awayGoals: goals(m.visitor_goals) ?? ra,
    pen1: m.pen1,
    pen2: m.pen2,
    stadium,
    channels: m.channels,
  });
}

export function matchesFromDay(raw: unknown, sourceTz: string): Match[] {
  const list = isRecord(raw) ? raw.matches : raw;
  return records(list).map((m) => matchFromDay(m, sourceTz)).filter((m) => m.id !== '');
}

export function matchesFromLeague(raw: unknown, sourceTz: string): Match[] {
  const list = isRecord(raw) ? raw.match : raw;
  return records(list).map((m) => matchFromLeague(m, sourceTz)).filter((m) => m.id !== '');
}

export function teamMatchesGroups(raw: unknown, sourceTz: string): TeamMatchesGroup[] {
  const groups = isRecord(raw) ? raw.matches : raw;
  return records(groups).map((g) => {
    const competition: TeamMatchesGroup['competition'] = {
      id: str(g.id),
      leagueId: str(g.league_id),
      name: str(g.completeName) ?? str(g.name) ?? 'Unknown competition',
      logo: null,
      flag: null,
      year: str(g.year),
      position: num(g.position_table),
    };
    const matches = records(g.matches)
      .map((m) => matchFromTeam(m, competition, sourceTz))
      .filter((m) => m.id !== '')
      .sort(byKickoff);
    return { competition, matches };
  });
}

export function liveCount(raw: unknown): LiveCount {
  return { total: isRecord(raw) ? (num(raw.total) ?? 0) : 0 };
}

export function byKickoff(a: Match, b: Match): number {
  return (a.kickoff ?? '').localeCompare(b.kickoff ?? '');
}
