import { describe, expect, it } from 'vitest';
import { competitionDetail, competitionsFromCategories } from '../src/normalize/competitions.js';
import { matchDetailFrom, matchEvents, matchLineups } from '../src/normalize/matchDetail.js';
import { liveCount, matchesFromDay, matchesFromLeague, teamMatchesGroups } from '../src/normalize/matches.js';
import { playerProfileFrom } from '../src/normalize/players.js';
import { leadersFrom, standingsFrom } from '../src/normalize/standings.js';
import { squadFrom, teamDetailFrom, teamsFrom, teamStatsFrom } from '../src/normalize/teams.js';
import { wallClockToIso, zonedToUtcIso } from '../src/normalize/time.js';
import { parseResult, penalties } from '../src/normalize/util.js';
import { fixture } from './helpers.js';

const MADRID = 'Europe/Madrid';

describe('time', () => {
  it('converts Madrid wall-clock to UTC across DST', () => {
    expect(zonedToUtcIso(2023, 3, 14, 20, 45, 0, MADRID)).toBe('2023-03-14T19:45:00.000Z'); // CET +1
    expect(zonedToUtcIso(2023, 8, 14, 20, 45, 0, MADRID)).toBe('2023-08-14T18:45:00.000Z'); // CEST +2
  });
  it('parses the API date formats', () => {
    expect(wallClockToIso('2023/03/14', MADRID, '20', '45')).toBe('2023-03-14T19:45:00.000Z');
    expect(wallClockToIso('2023-03-17 21:00:00', MADRID)).toBe('2023-03-17T20:00:00.000Z');
    expect(wallClockToIso('nonsense', MADRID)).toBeNull();
  });
});

describe('util', () => {
  it('parses results and penalties', () => {
    expect(parseResult('2-1')).toEqual([2, 1]);
    expect(parseResult('1 - 1')).toEqual([1, 1]);
    expect(parseResult('x-x')).toEqual([null, null]);
    expect(penalties('', '')).toBeNull();
    expect(penalties('99', '99')).toBeNull();
    expect(penalties('4', '3')).toEqual({ home: 4, away: 3 });
  });
});

describe('matches', () => {
  it('normalises matchsday (documented example)', () => {
    const matches = matchesFromDay(fixture('matchsday'), MADRID);
    expect(matches.length).toBe(40);
    const first = matches[0]!;
    expect(first).toMatchObject({
      id: '46072',
      status: 'scheduled',
      kickoff: '2023-03-14T19:45:00.000Z',
      hasTime: true,
      home: { id: '508', name: 'Blackpool', abbr: 'BPO' },
      away: { id: '2044', name: 'Queens Park Rangers' },
      score: { home: null, away: null },
      competition: { id: '25', leagueId: '67799', name: 'Championship' },
    });
    expect(first.home.shield).toMatch(/^https:\/\//);

    const live = matches.find((m) => m.status === 'live');
    expect(live?.liveMinute).toBe('13');
    expect(live?.score).toEqual({ home: 0, away: 0 });

    const finished = matches.filter((m) => m.status === 'finished');
    expect(finished.length).toBeGreaterThan(0);
    for (const m of finished) {
      expect(m.score.home).not.toBeNull();
      expect(m.winner).not.toBeNull();
    }
  });

  it('normalises matchs (competition round)', () => {
    const matches = matchesFromLeague(fixture('matchs'), MADRID);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0]).toMatchObject({ competition: { id: '1' }, status: 'scheduled' });
    expect(matches[0]!.stadium).toBeTruthy();
    expect(matches[0]!.kickoff).toMatch(/Z$/);
  });

  it('normalises matches_team grouped by competition', () => {
    const groups = teamMatchesGroups(fixture('matches_team'), MADRID);
    expect(groups.map((g) => g.competition.name)).toContain('Primera División');
    const liga = groups.find((g) => g.competition.id === '1')!;
    expect(liga.matches.length).toBe(38);
    expect(liga.competition.position).toBe(5);
    const first = liga.matches[0]!;
    expect(first.home.name).toBe('Real Betis');
    expect(first.score).toEqual({ home: 3, away: 0 });
    expect(first.winner).toBe('home');
  });

  it('reads the live count', () => {
    expect(liveCount(fixture('live_matches'))).toEqual({ total: 10 });
    expect(liveCount([])).toEqual({ total: 0 });
  });

  it('tolerates empty and odd responses', () => {
    expect(matchesFromDay([], MADRID)).toEqual([]);
    expect(matchesFromDay({ matches: null }, MADRID)).toEqual([]);
    expect(matchesFromDay(null, MADRID)).toEqual([]);
  });
});

describe('match detail', () => {
  it('normalises the match part of req=match (documented example)', () => {
    const m = matchDetailFrom(fixture('match'), MADRID)!;
    expect(m.id).toBe('49593');
    expect(m.year).toBe('2023');
    expect(m.home).toMatchObject({ id: '1236', name: 'Girona', abbr: 'GIR' });
    expect(m.away).toMatchObject({ id: '369', name: 'Atlético' });
    expect(m.competition).toMatchObject({ id: '1', leagueId: '67669', name: 'Primera División' });
    expect(m.kickoff).toBe('2023-03-13T20:00:00.000Z'); // no schedule_utc: 21:00 Madrid
    expect(m.status).toBe('finished');
    expect(m.score).toEqual({ home: 0, away: 1 });
    expect(m.penalties).toBeNull(); // pen1/pen2 = 0/0
    expect(m.winner).toBe('away');
    expect(m.referee).toBe('Mario Melero López');
    expect(m.coaches).toEqual({ home: 'Míchel', away: 'Diego Simeone' });
  });

  it('flattens goals, cards and subs into one timeline and drops other actions', () => {
    const { events } = matchDetailFrom(fixture('match'), MADRID)!;
    // 1 goal + 5 cards + 20 changes; the 3 injuries ("others", code 20) are dropped.
    expect(events).toHaveLength(26);
    expect(events.filter((e) => e.kind === 'yellow_card')).toHaveLength(5);
    expect(events.filter((e) => e.kind === 'sub_in')).toHaveLength(10);
    expect(events.filter((e) => e.kind === 'sub_out')).toHaveLength(10);
    expect(events.find((e) => e.kind === 'goal')).toMatchObject({ minute: 91, side: 'away', player: { id: '40603', name: 'Á. Morata' } });
    const minutes = events.map((e) => e.minute ?? 0);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
  });

  it('maps action codes and sides, and orders by half then minute', () => {
    const ev = (id: string, type: string, minute: string, period: string | undefined, team = 'local') => ({
      id, action_type: type, minute, period, team, player: `P${id}`, player_id: id,
    });
    const events = matchEvents({
      goals: [ev('1', '2', '47', '2'), ev('2', '6', '30', '1', 'visitor'), ev('3', '13', '10', '1')],
      cards: [ev('4', '4', '47', '1', 'visitor'), ev('5', '3', '80', '2'), ev('6', '5', '5', '1', 'nobody')],
      others: [ev('7', '20', '20', '1'), ev('8', '15', '60', '2')],
    });
    expect(events.map((e) => [e.id, e.kind, e.side])).toEqual([
      ['3', 'goal', 'home'],
      ['2', 'own_goal', 'away'],
      ['4', 'second_yellow', 'away'], // 45+2 in the first half comes before 47' of the second
      ['1', 'penalty_goal', 'home'],
      ['8', 'penalty_missed', 'home'],
      ['5', 'red_card', 'home'],
    ]);
    expect(matchEvents(null)).toEqual([]);
    expect(matchEvents([])).toEqual([]);
  });

  it('normalises line-ups in formation order', () => {
    const { lineups } = matchDetailFrom(fixture('match'), MADRID)!;
    expect(lineups!.home).toHaveLength(11);
    expect(lineups!.away).toHaveLength(11);
    expect(lineups!.home[0]).toEqual({
      id: '126651',
      name: 'P. Gazzaniga',
      number: '13',
      role: 'GK',
      image: 'https://t.resfu.com/img_data/players/medium/126651.jpg?size=60x&lossy=1&v=28',
      goals: 0,
      yellows: 1,
      reds: 0,
    });
    expect(matchLineups({ local: [], visitor: [] })).toBeNull();
    expect(matchLineups(null)).toBeNull();
  });

  it('returns null for responses without a match', () => {
    expect(matchDetailFrom(null, MADRID)).toBeNull();
    expect(matchDetailFrom([], MADRID)).toBeNull();
    expect(matchDetailFrom({}, MADRID)).toBeNull();
  });
});

describe('competitions', () => {
  it('normalises categories', () => {
    const comps = competitionsFromCategories(fixture('categories'));
    expect(comps.length).toBe(3);
    expect(comps[0]).toMatchObject({ id: '2468', name: 'Primera Federación', totalGroups: 2, currentRound: 28 });
  });

  it('builds competition detail with the 3 latest seasons', () => {
    const detail = competitionDetail(fixture('competition_info'), fixture('seasons'), '1');
    expect(detail?.name).toBe('Primera División');
    expect(detail?.phases[0]).toMatchObject({ group: '1', currentRound: 26, totalRounds: 38, isCurrent: true });
    expect(detail?.seasons.map((s) => s.year)).toEqual(['2023', '2022', '2021']);
  });
});

describe('standings and leaders', () => {
  it('normalises tables with legend', () => {
    const s = standingsFrom(fixture('tables'));
    expect(s.groups).toHaveLength(1);
    const rows = s.groups[0]!.rows;
    expect(rows).toHaveLength(20);
    expect(rows[0]).toMatchObject({ position: 1, team: { name: 'Barcelona' }, points: 65, played: 25, goalDifference: 39, mark: 1 });
    expect(rows[0]!.form).toEqual(['w', 'w', 'l', 'w', 'w']);
    expect(s.legend.map((l) => l.className)).toEqual(['cha', 'uefa', 'conf', 'desc']);
    expect(rows.find((r) => r.position === 10)?.mark).toBeNull();
  });

  it('normalises league_stats including the "asists" key', () => {
    const l = leadersFrom(fixture('league_stats'));
    expect(l.goals[0]).toMatchObject({ player: { name: 'R. Lewandowski', role: 'FWD' }, team: { name: 'Barcelona' }, value: 14 });
    expect(l.assists.length).toBeGreaterThan(0);
    expect(l.red_cards.length).toBeGreaterThan(0);
  });
});

describe('teams', () => {
  it('normalises the teams list', () => {
    const teams = teamsFrom(fixture('teams'));
    expect(teams).toHaveLength(20);
    expect(teams.find((t) => t.id === '183')).toMatchObject({ name: 'Almería', competitionTeamId: '6515748', color: '#ee1119' });
  });

  it('merges team_info and team', () => {
    const t = teamDetailFrom(fixture('team_info'), fixture('team'), MADRID);
    expect(t).not.toBeNull();
    expect(t).toMatchObject({
      id: '486',
      name: 'Real Betis',
      coach: 'Manuel Pellegrini',
      founded: '1907',
      colors: ['#009655', '#ffffff'],
      coreCompetition: { id: '1', leagueId: '67669', name: 'Primera División' },
    });
    expect(t!.stadium).toMatchObject({ name: 'Benito Villamarín', seats: 60721 });
    // Rounds 27-38 are unplayed placeholders (position 21 = max_range + 1) and must be dropped.
    expect(t!.progression?.points).toHaveLength(26);
    expect(t!.progression?.points.at(-1)).toMatchObject({ round: 26, position: 5 });
    expect(Math.max(...t!.progression!.points.map((p) => p.position))).toBeLessThanOrEqual(20);
    expect(t!.recentForm[0]).toMatchObject({ venue: 'away', result: 'w', kickoff: '2023-02-11T15:15:00.000Z' });
    expect(t!.tableSnippet.length).toBe(5);
  });

  it('works with only one of the two sources', () => {
    expect(teamDetailFrom(null, fixture('team'), MADRID)?.stadium?.name).toBe('Benito Villamarín');
    expect(teamDetailFrom(fixture('team_info'), null, MADRID)?.name).toBe('Real Betis');
    expect(teamDetailFrom(null, null, MADRID)).toBeNull();
  });

  it('normalises the squad sorted by role', () => {
    const squad = squadFrom(fixture('team_squad'));
    expect(squad.length).toBe(37);
    expect(squad[0]!.role).toBe('GK');
    expect(squad.at(-1)!.role).toBe('FWD');
  });

  it('normalises team_complete_stats', () => {
    const s = teamStatsFrom(fixture('team_complete_stats'))!;
    expect(s.competitions[0]).toMatchObject({
      name: 'Primera División',
      points: 38,
      overall: { played: 25, won: 12, drawn: 6, lost: 7 },
      home: { played: 12, won: 6 },
      away: { played: 13, won: 6 },
    });
    expect(s.goalsByInterval).toHaveLength(9);
    expect(s.goalsByInterval[0]).toEqual({ label: "0-10'", from: 0, to: 10, goals: 4 });
    expect(s.totalGoals).toBe(42);
    expect(s.body?.avgAge).toBeCloseTo(27.41, 1);
  });
});

describe('players', () => {
  it('merges player and player_detail_info', () => {
    const p = playerProfileFrom(fixture('player'), fixture('player_detail_info'))!;
    expect(p).toMatchObject({
      id: '74892',
      name: 'Carvajal',
      role: 'DEF',
      foot: 'right',
      birthplace: 'Leganés',
      marketValueM: 39.445,
      team: { id: '2107', name: 'Real Madrid' },
      national: { caps: 32 },
      contract: { end: '2025-06-30' },
    });
    expect(p.positions[0]).toEqual({ code: 'RB', pct: 49 });
    expect(p.seasonStats[0]).toMatchObject({ competition: { name: 'Primera División' }, appearances: 20, minutes: 1366, starts: 15 });
  });

  it('returns null when nothing is known', () => {
    expect(playerProfileFrom({}, {})).toBeNull();
  });
});
