import type { Match } from '@fd/shared';
import { describe, expect, it } from 'vitest';
import { legendColors } from '../components/standings/legendColors';
import { addDays, seasonLabel } from './format';
import { byImportance, groupByCompetition, isLive, statusText } from './match';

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
