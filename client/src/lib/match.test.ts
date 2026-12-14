import type { Match, MatchEvent } from '@fd/shared';
import { describe, expect, it } from 'vitest';
import { legendColors } from '../components/standings/legendColors';
import { addDays, seasonLabel } from './format';
import { byImportance, groupByCompetition, isLive, matchPath, matchRefetchMs, minuteLabel, statusText, timelineItems } from './match';

const match = (over: Partial<Match> = {}): Match => ({
  id: '1',
  year: '2025',
  round: '1',
  competition: { id: '1', leagueId: '100', name: 'LaLiga', logo: null, flag: null },
  kickoff: '2025-01-01T20:00:00.000Z',
  hasTime: true,
  status: 'scheduled',
  statusCode: -1,
  liveMinute: null,
  home: { id: '1', name: 'Home', abbr: null, shield: null },
  away: { id: '2', name: 'Away', abbr: null, shield: null },
  score: { home: null, away: null },
  penalties: null,
  winner: null,
  stadium: null,
  channels: [],
  importance: 10,
  ...over,
});

describe('match helpers', () => {
  it('labels statuses', () => {
    expect(statusText(match({ status: 'live', liveMinute: '67' }))).toBe("67'");
    expect(statusText(match({ status: 'halftime' }))).toBe('HT');
    expect(statusText(match({ status: 'finished' }))).toBe('FT');
    expect(statusText(match({ hasTime: false }))).toBe('TBD');
    expect(isLive(match({ status: 'penalties' }))).toBe(true);
    expect(isLive(match({ status: 'finished' }))).toBe(false);
  });

  it('groups by competition, most important first', () => {
    const groups = groupByCompetition([
      match({ id: 'a', competition: { id: '2', leagueId: '200', name: 'Minor', logo: null, flag: null }, importance: 5 }),
      match({ id: 'b', importance: 90 }),
      match({ id: 'c', importance: 80 }),
    ]);
    expect(groups.map((g) => g.name)).toEqual(['LaLiga', 'Minor']);
    expect(groups[0]!.matches).toHaveLength(2);
  });

  it('sorts by importance then kick-off', () => {
    const list = [match({ id: 'x', importance: 1 }), match({ id: 'y', importance: 50 })].sort(byImportance);
    expect(list[0]!.id).toBe('y');
  });
});

describe('format helpers', () => {
  it('handles seasons and dates', () => {
    expect(seasonLabel('2023')).toBe('2022/23');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
});

describe('legend colours', () => {
  it('assigns slots in fixed order and keeps relegation red', () => {
    const colors = legendColors([
      { mark: 5, title: 'Relegation', className: 'desc' },
      { mark: 1, title: 'Champions League', className: 'cha' },
      { mark: 2, title: 'Europa League', className: 'uefa' },
    ]);
    expect(colors.get(1)).toBe('var(--series-1)');
    expect(colors.get(2)).toBe('var(--series-2)');
    expect(colors.get(5)).toBe('var(--series-critical)');
  });
});

describe('match detail helpers', () => {
  const ev = (id: string, kind: MatchEvent['kind'], minute: number, side: MatchEvent['side'] = 'home', period: number | null = 2): MatchEvent => ({
    id,
    kind,
    minute,
    period,
    side,
    player: { id, name: `P${id}`, image: null },
  });

  it('groups substitutions by team and minute without pairing them', () => {
    const items = timelineItems([
      ev('1', 'goal', 50, 'away'),
      ev('2', 'sub_in', 72),
      ev('3', 'yellow_card', 72, 'away'),
      ev('4', 'sub_in', 72),
      ev('5', 'sub_out', 72),
      ev('6', 'sub_out', 72, 'away'),
      ev('7', 'sub_out', 72),
    ]);
    expect(items.map((i) => i.type)).toEqual(['event', 'subs', 'event', 'subs']);
    const home = items[1]!;
    expect(home.type === 'subs' && [home.on.map((p) => p.name), home.off.map((p) => p.name)]).toEqual([
      ['P2', 'P4'],
      ['P5', 'P7'],
    ]);
    expect(timelineItems([])).toEqual([]);
  });

  it('labels minutes with stoppage time when the half is known', () => {
    expect(minuteLabel(23, 1)).toBe("23'");
    expect(minuteLabel(47, 1)).toBe("45+2'");
    expect(minuteLabel(94, 2)).toBe("90+4'");
    expect(minuteLabel(94, null)).toBe("94'");
    expect(minuteLabel(null, 1)).toBe('');
  });

  it('refreshes live matches fast and recently finished ones for a while', () => {
    const kickoff = '2026-12-13T11:30:00.000Z';
    const at = (h: number) => Date.parse(kickoff) + h * 3_600_000;
    expect(matchRefetchMs(match({ status: 'live', kickoff }), at(0.5))).toBe(30_000);
    expect(matchRefetchMs(match({ status: 'finished', kickoff }), at(2.5))).toBe(120_000);
    expect(matchRefetchMs(match({ status: 'finished', kickoff }), at(5))).toBe(false);
    expect(matchRefetchMs(match({ status: 'scheduled', kickoff }), at(-1))).toBe(60_000);
    expect(matchRefetchMs(match({ status: 'scheduled', kickoff }), at(-24))).toBe(false);
    expect(matchRefetchMs(match({ status: 'postponed', kickoff }), at(0))).toBe(false);
    expect(matchRefetchMs(undefined)).toBe(false);
  });

  it('builds the match link with the season', () => {
    expect(matchPath({ id: '55682', year: '2027' })).toBe('/matches/55682?year=2027');
    expect(matchPath({ id: '55682', year: null })).toBe('/matches/55682');
  });
});
