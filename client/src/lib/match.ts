import type { Match, MatchStatus, PlayerRole } from '@fd/shared';
import { time } from './format';

export const LIVE_STATUSES: readonly MatchStatus[] = ['live', 'halftime', 'extra_time', 'penalties'];
export const isLive = (m: Pick<Match, 'status'>) => LIVE_STATUSES.includes(m.status);
export const isFinished = (m: Pick<Match, 'status'>) => m.status === 'finished';
export const isUpcoming = (m: Pick<Match, 'status'>) => m.status === 'scheduled';

/** Short status text for a match row. */
export function statusText(m: Match): string {
  switch (m.status) {
    case 'live':
      return m.liveMinute ? `${m.liveMinute}'` : 'Live';
    case 'halftime':
      return 'HT';
    case 'extra_time':
      return m.liveMinute ? `ET ${m.liveMinute}'` : 'ET';
    case 'penalties':
      return 'Pens';
    case 'finished':
      return 'FT';
    case 'postponed':
      return 'Postp.';
    case 'scheduled':
      return m.hasTime ? time(m.kickoff) : 'TBD';
    default:
      return '–';
  }
}

export const STATUS_LABEL: Record<MatchStatus, string> = {
  scheduled: 'Not started',
  live: 'Live',
  halftime: 'Half-time',
  extra_time: 'Extra time',
  penalties: 'Penalty shoot-out',
  finished: 'Full time',
  postponed: 'Postponed',
  unknown: 'Unknown',
};

export interface CompetitionGroup {
  key: string;
  id: string | null;
  name: string;
  logo: string | null;
  flag: string | null;
  importance: number;
  matches: Match[];
}

/** Groups matches by competition; groups are ordered by importance, then name. */
export function groupByCompetition(matches: Match[]): CompetitionGroup[] {
  const groups = new Map<string, CompetitionGroup>();
  for (const m of matches) {
    const key = m.competition.leagueId ?? m.competition.id ?? m.competition.name;
    let g = groups.get(key);
    if (!g) {
      g = { key, id: m.competition.id, name: m.competition.name, logo: m.competition.logo, flag: m.competition.flag, importance: 0, matches: [] };
      groups.set(key, g);
    }
    g.matches.push(m);
    g.importance = Math.max(g.importance, m.importance ?? 0);
  }
  return [...groups.values()].sort((a, b) => b.importance - a.importance || a.name.localeCompare(b.name));
}

/** Most important matches first (ties: earliest kick-off). */
export function byImportance(a: Match, b: Match): number {
  return (b.importance ?? 0) - (a.importance ?? 0) || (a.kickoff ?? '').localeCompare(b.kickoff ?? '');
}

export const ROLE_LABEL: Record<PlayerRole, string> = {
  GK: 'Goalkeeper',
  DEF: 'Defender',
  MID: 'Midfielder',
  FWD: 'Forward',
};
