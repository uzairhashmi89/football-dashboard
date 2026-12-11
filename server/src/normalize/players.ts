import type { PlayerProfile, PlayerSeasonStats } from '@fd/shared';
import { img, isRecord, num, numOr, records, role, str, upperCode, type Raw } from './util.js';

const FOOT: Record<string, PlayerProfile['foot']> = { '1': 'right', '2': 'both', '3': 'left' };

function positions(...sources: Raw[]): PlayerProfile['positions'] {
  for (const src of sources) {
    const list: PlayerProfile['positions'] = [];
    for (let i = 1; i <= 4; i++) {
      const code = str(src[`pos${i}`]);
      if (code) list.push({ code, pct: num(src[`pos${i}p`]) });
    }
    if (list.length) return list;
  }
  return [];
}

function seasonStats(v: unknown): PlayerSeasonStats[] {
  return records(v)
    .map((s) => ({
      year: str(s.year),
      competition: { id: str(s.category_id), name: str(s.category_name) ?? 'Unknown', logo: img(s.category_logo) },
      team: { id: str(s.team_id), name: str(s.team_name) ?? 'Unknown', abbr: null, shield: img(s.team_shield) },
      appearances: numOr(s.games_played, 0),
      starts: numOr(s.lineups, 0),
      benched: numOr(s.reserved, 0),
      minutes: numOr(s.minutes_played, 0),
      goals: numOr(s.goals, 0),
      assists: numOr(s.assists, 0),
      yellowCards: numOr(s.yellow_cards, 0),
      redCards: numOr(s.red_cards, 0),
      goalsConceded: numOr(s.goals_conceded, 0),
    }))
    .sort((a, b) => (b.year ?? '').localeCompare(a.year ?? '') || b.appearances - a.appearances);
}

/**
 * `req=player` (season stats, contract, team) merged with
 * `req=player_detail_info` (birthplace, market value, national team).
 */
export function playerProfileFrom(playerRaw: unknown, detailRaw: unknown): PlayerProfile | null {
  const p: Raw = isRecord(playerRaw) && str(playerRaw.player_id) ? playerRaw : {};
  const d: Raw = isRecord(detailRaw) && isRecord(detailRaw.player) ? detailRaw.player : {};
  const id = str(p.player_id) ?? str(d.player_id);
  if (!id) return null;

  const pick = (key: string, altKey = key) => p[key] ?? d[altKey];
  const firstName = str(pick('name'));
  const lastName = str(pick('last_name'));
  const teamId = str(p.team_id) ?? str(d.team_id);
  const teamName = str(p.team_name) ?? str(d.current_team_name);
  const caps = num(d.national_caps);
  const contractStart = str(p.contract_start);
  const contractEnd = str(p.contract_end);

  return {
    id,
    name: str(pick('nick')) ?? ([firstName, lastName].filter(Boolean).join(' ') || 'Unknown'),
    firstName,
    lastName,
    age: num(pick('age')),
    birthdate: str(pick('birthdate')),
    birthplace: str(d.birthplace) ?? str(d.city_birth),
    countryCode: upperCode(pick('CountryCode')),
    flag: img(pick('country_flag')),
    height: num(pick('height')),
    weight: num(pick('weight')),
    foot: FOOT[str(pick('foot')) ?? ''] ?? null,
    role: role(pick('role')),
    avatar: img(pick('player_avatar')),
    squadNumber: str(pick('squad_number')),
    positions: positions(p, d),
    contract: contractStart || contractEnd ? { start: contractStart, end: contractEnd } : null,
    marketValueM: num(d.real_value),
    team: teamId || teamName ? { id: teamId, name: teamName ?? 'Unknown', abbr: null, shield: img(p.team_shield) } : null,
    competition: str(p.competition_name) || str(d.current_category_name)
      ? { name: str(p.competition_name) ?? str(d.current_category_name) ?? '', logo: img(p.competition_logo) }
      : null,
    national:
      caps !== null && caps > 0
        ? {
            caps,
            goals: num(d.national_goals),
            debut: str(d.national_debut),
            countryCode: upperCode(d.national_cc),
          }
        : null,
    seasonStats: seasonStats(p.statistics_resume),
  };
}
