import type { Match, MatchEvent, MatchEventKind, MatchStatus, PlayerRole } from '@fd/shared';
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

// --- Match detail ---------------------------------------------------------------

/** Link to a match's detail page (`year` selects the season upstream). */
export const matchPath = (m: Pick<Match, 'id' | 'year'>) => `/matches/${m.id}${m.year ? `?year=${m.year}` : ''}`;

const MINUTE_MS = 60_000;

/**
 * How often an open match page refreshes. Live: every 30 s (the API caches match
 * detail for 30 s). Lower leagues often publish cards and substitutions up to two
 * hours after full time, so a finished match keeps refreshing for a while after kick-off.
 * A match about to start is refreshed so the page flips to live by itself.
 */
export function matchRefetchMs(m: Pick<Match, 'status' | 'kickoff'> | undefined, now = Date.now()): number | false {
  if (!m) return false;
  if (isLive(m)) return 30_000;
  const sinceKickoff = m.kickoff ? now - Date.parse(m.kickoff) : Number.NaN;
  if (Number.isNaN(sinceKickoff)) return false;
  if (m.status === 'finished' && sinceKickoff < 4 * 60 * MINUTE_MS) return 2 * MINUTE_MS;
  if (m.status === 'scheduled' && sinceKickoff > -90 * MINUTE_MS && sinceKickoff < 3 * 60 * MINUTE_MS) return MINUTE_MS;
  return false;
}

/** "23'", "45+2'", "90+4'" (stoppage time when the half is known). */
export function minuteLabel(minute: number | null, period: number | null): string {
  if (minute === null) return '';
  const end = period === 1 ? 45 : period === 2 ? 90 : period === 3 ? 105 : period === 4 ? 120 : null;
  return end !== null && minute > end ? `${end}+${minute - end}'` : `${minute}'`;
}

export const EVENT_LABEL: Record<MatchEventKind, string> = {
  goal: 'Goal',
  penalty_goal: 'Penalty',
  own_goal: 'Own goal',
  penalty_missed: 'Missed penalty',
  yellow_card: 'Yellow card',
  second_yellow: 'Second yellow',
  red_card: 'Red card',
  sub_in: 'On',
  sub_out: 'Off',
};

type EventPlayer = MatchEvent['player'];

export type TimelineItem =
  | { type: 'event'; key: string; side: MatchEvent['side']; minute: number | null; period: number | null; event: MatchEvent }
  | { type: 'subs'; key: string; side: MatchEvent['side']; minute: number | null; period: number | null; on: EventPlayer[]; off: EventPlayer[] };

/**
 * Timeline rows: goals and cards one by one, substitutions grouped by team and
 * minute. The API sends "on" and "off" as separate events with no link between
 * them, so a group lists who came on and who went off without pairing them.
 */
export function timelineItems(events: MatchEvent[]): TimelineItem[] {
  const items: TimelineItem[] = [];
  const subs = new Map<string, Extract<TimelineItem, { type: 'subs' }>>();
  for (const e of events) {
    if (e.kind !== 'sub_in' && e.kind !== 'sub_out') {
      items.push({ type: 'event', key: `e${e.id}`, side: e.side, minute: e.minute, period: e.period, event: e });
      continue;
    }
    const key = `s${e.period ?? ''}-${e.minute ?? ''}-${e.side}`;
    let group = subs.get(key);
    if (!group) {
      group = { type: 'subs', key, side: e.side, minute: e.minute, period: e.period, on: [], off: [] };
      subs.set(key, group);
      items.push(group);
    }
    (e.kind === 'sub_in' ? group.on : group.off).push(e.player);
  }
  return items;
}
