import type { LeaderCategory, LeaderEntry, Leaders, StandingRow, Standings, StandingsGroup, StandingsLegend } from '@fd/shared';
import { form, img, isRecord, num, numOr, records, role, str, upperCode } from './util.js';

function direction(v: unknown): StandingRow['direction'] {
  const s = str(v)?.toLowerCase();
  if (!s) return null;
  if (s === 'up' || s === 'sube' || s === '1') return 'up';
  if (s === 'down' || s === 'baja' || s === '-1') return 'down';
  return null;
}

function row(r: Record<string, unknown>): StandingRow {
  const wins = numOr(r.wins, 0);
  const draws = numOr(r.draws, 0);
  const losses = numOr(r.losses, 0);
  const goalsFor = numOr(r.gf, 0);
  const goalsAgainst = numOr(r.ga, 0);
  return {
    position: numOr(r.pos, 0),
    team: {
      id: str(r.id),
      name: str(r.team) ?? 'Unknown',
      abbr: str(r.abbr),
      shield: img(r.shield),
      countryCode: upperCode(r.countrycode),
    },
    played: wins + draws + losses,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    goalDifference: num(r.avg) ?? goalsFor - goalsAgainst,
    points: numOr(r.points, 0),
    form: form(r.form),
    mark: num(r.mark),
    direction: direction(r.direction),
  };
}

/** `req=tables` → standings, split by group when the competition has several. */
export function standingsFrom(raw: unknown): Standings {
  const root = isRecord(raw) ? raw : {};
  const byGroup = new Map<string, StandingsGroup>();
  for (const r of records(root.table)) {
    const group = str(r.group) ?? '1';
    let g = byGroup.get(group);
    if (!g) {
      g = { group, name: str(r.group_name), rows: [] };
      byGroup.set(group, g);
    }
    g.rows.push(row(r));
  }
  for (const g of byGroup.values()) g.rows.sort((a, b) => a.position - b.position);

  const legend = new Map<number, StandingsLegend>();
  for (const l of records(root.legends)) {
    for (const item of records(l.legend)) {
      const mark = num(item.pos);
      const title = str(item.title);
      if (mark !== null && title && !legend.has(mark)) {
        legend.set(mark, { mark, title, className: str(item.class_color) });
      }
    }
  }

  const info = isRecord(root.info) ? root.info : {};
  return {
    type: str(info.type),
    groups: [...byGroup.values()],
    legend: [...legend.values()].sort((a, b) => a.mark - b.mark),
  };
}

/** Category keys used by `req=league_stats`. The live example uses the typo `asists`. */
const CATEGORY_KEYS: Record<LeaderCategory, string[]> = {
  goals: ['goals'],
  assists: ['assists', 'asists'],
  yellow_cards: ['yellow_cards'],
  red_cards: ['red_cards'],
};

function leader(e: Record<string, unknown>): LeaderEntry {
  const nick = str(e.nick);
  const fullName = [str(e.name), str(e.last_name)].filter(Boolean).join(' ') || null;
  return {
    player: {
      id: str(e.player_id) ?? '',
      name: nick ?? fullName ?? 'Unknown',
      fullName,
      image: img(e.player_image),
      countryCode: upperCode(e.flag),
      role: role(e.role),
    },
    team: { id: str(e.team_id), name: str(e.team_name) ?? 'Unknown', abbr: null, shield: img(e.team_shield) },
    value: numOr(e.total, 0),
  };
}

/** `req=league_stats` → leader boards per category, sorted by value. */
export function leadersFrom(raw: unknown): Leaders {
  const stats = isRecord(raw) && isRecord(raw.stats) ? raw.stats : {};
  const pick = (cat: LeaderCategory) => {
    const key = CATEGORY_KEYS[cat].find((k) => Array.isArray(stats[k]) || isRecord(stats[k]));
    return records(key ? stats[key] : [])
      .map(leader)
      .filter((e) => e.player.id !== '')
      .sort((a, b) => b.value - a.value);
  };
  return {
    goals: pick('goals'),
    assists: pick('assists'),
    yellow_cards: pick('yellow_cards'),
    red_cards: pick('red_cards'),
  };
}
