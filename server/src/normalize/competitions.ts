import type { Competition, CompetitionDetail, CompetitionPhase, Season } from '@fd/shared';
import { bool, img, isRecord, num, numOr, records, str } from './util.js';

/** `req=categories` → contracted competitions, ordered as the API orders them. */
export function competitionsFromCategories(raw: unknown): Competition[] {
  const list = isRecord(raw) ? raw.category : raw;
  return records(list)
    .map((c, index): Competition => ({
      id: str(c.id) ?? '',
      leagueId: str(c.league_id),
      name: str(c.name) ?? str(c.shortName) ?? 'Unknown competition',
      shortName: str(c.shortName) ?? str(c.name) ?? 'Unknown',
      logo: img(c.logo_png) ?? img(c.logo),
      flag: img(c.flag),
      country: str(c.country),
      continent: str(c.continent),
      year: str(c.year),
      currentRound: num(c.current_round),
      totalRounds: num(c.total_rounds),
      totalGroups: numOr(c.total_group, 1),
      groupCode: str(c.group_code),
      isPlayoff: bool(c.playoff),
      ended: bool(c.end),
      startDate: str(c.start_date),
      endDate: str(c.end_date),
      order: num(c.order) ?? index,
    }))
    .filter((c) => c.id !== '')
    .sort((a, b) => a.order - b.order);
}

function phases(v: unknown): CompetitionPhase[] {
  return records(v).map((p) => ({
    group: str(p.group) ?? '1',
    type: str(p.type),
    name: str(p.extraName) ?? str(p.name),
    currentRound: num(p.current_round),
    totalRounds: num(p.total_rounds),
    totalTeams: num(p.total_teams),
    isCurrent: bool(p.is_current),
  }));
}

export function seasonsFrom(raw: unknown): Season[] {
  const list = isRecord(raw) ? raw.seasons : raw;
  return records(list)
    .map((s) => ({ year: str(s.year) ?? '', title: str(s.title) ?? str(s.year) ?? '' }))
    .filter((s) => /^\d{4}$/.test(s.year))
    .sort((a, b) => b.year.localeCompare(a.year));
}

/**
 * `req=competition_info` (+ `req=seasons`) → competition header data.
 * The docs say data is available for the current season and the 2 previous ones,
 * so only the 3 most recent seasons are offered.
 */
export function competitionDetail(info: unknown, seasonsRaw: unknown, id: string): CompetitionDetail | null {
  const list = isRecord(info) ? info.competitions : info;
  const comp = records(list).find((c) => str(c.id) === id) ?? records(list)[0];
  if (!comp) return null;
  return {
    id: str(comp.id) ?? id,
    name: str(comp.name) ?? 'Unknown competition',
    year: str(comp.year),
    logo: img(comp.logo),
    flag: img(comp.flag),
    phases: phases(comp.phases),
    seasons: seasonsFrom(seasonsRaw).slice(0, 3),
  };
}
