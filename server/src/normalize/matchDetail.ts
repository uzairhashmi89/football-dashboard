import type { LineupPlayer, MatchDetail, MatchEvent, MatchEventKind } from '@fd/shared';
import { matchFromDetail } from './matches.js';
import { img, isRecord, num, numOr, records, role, str, type Raw } from './util.js';

/**
 * Upstream `action_type` codes (documented under `req=live`, field `ic`) mapped to
 * the events the dashboard shows. Everything else (injuries, corners, man of the
 * match, ...) is dropped.
 */
const EVENT_KINDS: Record<string, MatchEventKind> = {
  '1': 'goal',
  '11': 'goal', // with the foot
  '12': 'goal', // header
  '13': 'goal', // free kick
  '2': 'penalty_goal',
  '6': 'own_goal',
  '15': 'penalty_missed',
  '16': 'penalty_missed', // saved
  '5': 'yellow_card',
  '4': 'second_yellow',
  '3': 'red_card',
  '19': 'sub_in',
  '18': 'sub_out',
};

const SIDES: Record<string, MatchEvent['side']> = { local: 'home', visitor: 'away' };

function event(e: Raw): MatchEvent | null {
  const kind = EVENT_KINDS[str(e.action_type) ?? ''];
  const side = SIDES[str(e.team) ?? ''];
  if (!kind || !side) return null;
  return {
    id: str(e.id) ?? '',
    minute: num(e.minute),
    period: num(e.period),
    kind,
    side,
    player: { id: str(e.player_id), name: str(e.player) ?? 'Unknown player', image: img(e.player_img) },
  };
}

/** Half the event belongs to; old responses have no `period`, so it is inferred from the minute. */
const periodOf = (e: MatchEvent) => e.period ?? ((e.minute ?? 0) <= 45 ? 1 : 2);

function byTime(a: MatchEvent, b: MatchEvent): number {
  return periodOf(a) - periodOf(b) || (a.minute ?? 0) - (b.minute ?? 0) || numOr(a.id, 0) - numOr(b.id, 0);
}

/** `events` is grouped upstream (`goals`, `cards`, `changes`, `others`); flatten it into one timeline. */
export function matchEvents(raw: unknown): MatchEvent[] {
  const groups = isRecord(raw) ? Object.values(raw) : [];
  return groups
    .flatMap((g) => records(g))
    .map(event)
    .filter((e): e is MatchEvent => e !== null)
    .sort(byTime);
}

function lineupPlayer(p: Raw): LineupPlayer {
  const fullName = [str(p.name), str(p.last_name)].filter(Boolean).join(' ');
  return {
    id: str(p.id) ?? str(p.idplayer),
    name: str(p.nick) ?? (fullName || 'Unknown player'),
    number: str(p.num),
    role: role(p.role),
    image: img(p.image),
    goals: numOr(p.goals, 0),
    yellows: numOr(p.yellows, 0),
    reds: numOr(p.reds, 0),
  };
}

/** Starting XIs in formation order (`pos`); null when neither side has been published. */
export function matchLineups(raw: unknown): MatchDetail['lineups'] {
  if (!isRecord(raw)) return null;
  const side = (v: unknown) =>
    records(v)
      .sort((a, b) => numOr(a.pos, 99) - numOr(b.pos, 99))
      .map(lineupPlayer);
  const home = side(raw.local);
  const away = side(raw.visitor);
  return home.length || away.length ? { home, away } : null;
}

function referee(m: Raw): string | null {
  const main = isRecord(m.match_referee_complete) ? m.match_referee_complete.main_referee : null;
  if (isRecord(main)) return str(main.name) ?? str(main.showName);
  return str(m.referee);
}

/** `req=match`. Returns null when the response does not describe a match. */
export function matchDetailFrom(raw: unknown, sourceTz: string): MatchDetail | null {
  if (!isRecord(raw)) return null;
  const match = matchFromDetail(raw, sourceTz);
  if (match.id === '') return null;
  return {
    ...match,
    referee: referee(raw),
    coaches: { home: str(raw.local_coach), away: str(raw.visitor_coach) },
    events: matchEvents(raw.events),
    lineups: matchLineups(raw.lineups),
  };
}
