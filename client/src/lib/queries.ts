import type {
  Competition,
  CompetitionDetail,
  LiveCount,
  Leaders,
  Match,
  MatchDetail,
  MatchesResponse,
  PlayerProfile,
  SquadPlayer,
  Standings,
  TeamDetail,
  TeamMatchesGroup,
  TeamSeasonStats,
  TeamSummary,
} from '@fd/shared';
import { keepPreviousData, QueryClient, useQuery } from '@tanstack/react-query';
import { apiGet, isPermanentError } from './api';
import { todayKey } from './format';
import { matchRefetchMs } from './match';

const MINUTE = 60_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: MINUTE,
      gcTime: 15 * MINUTE,
      refetchOnWindowFocus: false, // protects the API quota
      retry: (count, error) => !isPermanentError(error) && count < 2,
    },
  },
});

// --- Matches -----------------------------------------------------------------

/** Matches of one local day. Today's list refreshes every minute (scores change). */
export function useMatchesByDate(date: string) {
  const isToday = date === todayKey();
  return useQuery({
    queryKey: ['matches', 'date', date],
    queryFn: ({ signal }) => apiGet<MatchesResponse>('/matches', { date }, signal),
    staleTime: isToday ? MINUTE : 10 * MINUTE,
    refetchInterval: isToday ? MINUTE : false,
    placeholderData: keepPreviousData,
  });
}

/**
 * Matches in play. Polled every 60 s: the API caches this data upstream for
 * about 90 s, so polling faster would not bring fresher scores.
 */
export function useLiveMatches() {
  return useQuery({
    queryKey: ['matches', 'live'],
    queryFn: ({ signal }) => apiGet<MatchesResponse>('/matches', { live: 1 }, signal),
    staleTime: 30_000,
    refetchInterval: MINUTE,
  });
}

/** One match with its timeline and line-ups; refresh rate follows the match state (see `matchRefetchMs`). */
export function useMatch(id: string | undefined, year?: string) {
  return useQuery({
    queryKey: ['match', id, year],
    queryFn: ({ signal }) => apiGet<MatchDetail>(`/matches/${id}`, { year }, signal),
    enabled: Boolean(id),
    staleTime: 30_000,
    refetchInterval: (query) => matchRefetchMs(query.state.data),
  });
}

export function useLiveCount() {
  return useQuery({
    queryKey: ['live-count'],
    queryFn: ({ signal }) => apiGet<LiveCount>('/live/count', {}, signal),
    staleTime: MINUTE,
    refetchInterval: 2 * MINUTE,
    retry: false,
  });
}

// --- Competitions ------------------------------------------------------------

export function useCompetitions() {
  return useQuery({
    queryKey: ['competitions'],
    queryFn: ({ signal }) => apiGet<Competition[]>('/competitions', {}, signal),
    staleTime: 30 * MINUTE,
  });
}

export function useCompetition(id: string | undefined, year?: string) {
  return useQuery({
    queryKey: ['competition', id, year],
    queryFn: ({ signal }) => apiGet<CompetitionDetail>(`/competitions/${id}`, { year }, signal),
    enabled: Boolean(id),
    staleTime: 10 * MINUTE,
  });
}

export function useStandings(id: string | undefined, opts: { year?: string; group?: string } = {}) {
  return useQuery({
    queryKey: ['standings', id, opts.year, opts.group],
    queryFn: ({ signal }) => apiGet<Standings>(`/competitions/${id}/standings`, opts, signal),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useCompetitionMatches(id: string | undefined, opts: { year?: string; group?: string; round?: number }) {
  return useQuery({
    queryKey: ['competition-matches', id, opts.year, opts.group, opts.round],
    queryFn: ({ signal }) =>
      apiGet<{ round: number | null; matches: Match[] }>(`/competitions/${id}/matches`, opts, signal),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useCompetitionTeams(id: string | undefined) {
  return useQuery({
    queryKey: ['competition-teams', id],
    queryFn: ({ signal }) => apiGet<TeamSummary[]>(`/competitions/${id}/teams`, {}, signal),
    enabled: Boolean(id),
    staleTime: 30 * MINUTE,
  });
}

export function useLeaders(id: string | undefined, opts: { year?: string } = {}) {
  return useQuery({
    queryKey: ['leaders', id, opts.year],
    queryFn: ({ signal }) => apiGet<Leaders>(`/competitions/${id}/leaders`, opts, signal),
    enabled: Boolean(id),
    staleTime: 5 * MINUTE,
    placeholderData: keepPreviousData,
  });
}

// --- Teams -------------------------------------------------------------------

export function useTeam(id: string | undefined) {
  return useQuery({
    queryKey: ['team', id],
    queryFn: ({ signal }) => apiGet<TeamDetail>(`/teams/${id}`, {}, signal),
    enabled: Boolean(id),
    staleTime: 5 * MINUTE,
  });
}

export function useTeamMatches(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['team-matches', id],
    queryFn: ({ signal }) => apiGet<TeamMatchesGroup[]>(`/teams/${id}/matches`, {}, signal),
    enabled: Boolean(id) && enabled,
    staleTime: 10 * MINUTE,
  });
}

export function useTeamSquad(id: string | undefined, category: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['team-squad', id, category],
    queryFn: ({ signal }) => apiGet<SquadPlayer[]>(`/teams/${id}/squad`, { category }, signal),
    enabled: Boolean(id) && enabled,
    staleTime: 10 * MINUTE,
  });
}

export function useTeamStats(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['team-stats', id],
    queryFn: ({ signal }) => apiGet<TeamSeasonStats>(`/teams/${id}/stats`, {}, signal),
    enabled: Boolean(id) && enabled,
    staleTime: 30 * MINUTE,
  });
}

// --- Players -----------------------------------------------------------------

export function usePlayer(id: string | undefined) {
  return useQuery({
    queryKey: ['player', id],
    queryFn: ({ signal }) => apiGet<PlayerProfile>(`/players/${id}`, {}, signal),
    enabled: Boolean(id),
    staleTime: 10 * MINUTE,
  });
}
