import type { Match } from '@fd/shared';
import { CalendarClock, CheckCircle2, ChevronRight, ListOrdered, Radio, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useActiveCompetition } from '../components/competition/CompetitionPicker';
import { PageHeader } from '../components/layout/PageHeader';
import { MatchCard } from '../components/match/MatchCard';
import { MatchList } from '../components/match/MatchList';
import { LeadersList } from '../components/player/LeadersList';
import { QueryState } from '../components/QueryState';
import { StandingsTable } from '../components/standings/StandingsTable';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { RefreshIndicator } from '../components/ui/RefreshIndicator';
import { Skeleton, SkeletonRows } from '../components/ui/Skeleton';
import { StatTile } from '../components/ui/StatTile';
import { addDays, longDate, number, relative, todayKey } from '../lib/format';
import { useDocumentTitle, useNow } from '../lib/hooks';
import { byImportance, isFinished, isLive, isUpcoming } from '../lib/match';
import { useLeaders, useMatchesByDate, useStandings } from '../lib/queries';

const byKickoff = (a: Match, b: Match) => (a.kickoff ?? '').localeCompare(b.kickoff ?? '');
const top = (list: Match[], n: number) => [...list].sort(byImportance).slice(0, n);

function SectionLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="inline-flex items-center text-sm font-medium text-muted hover:text-ink">
      {children} <ChevronRight className="size-4" aria-hidden />
    </Link>
  );
}

export default function OverviewPage() {
  useDocumentTitle('Overview');
  const today = todayKey();
  const todayQ = useMatchesByDate(today);
  const yesterdayQ = useMatchesByDate(addDays(today, -1));
  const { active, id: competitionId } = useActiveCompetition(null);
  const standingsQ = useStandings(competitionId);
  const leadersQ = useLeaders(competitionId);

  const matches = todayQ.data?.matches ?? [];
  const live = matches.filter(isLive);
  const upcoming = matches.filter(isUpcoming);
  const finished = matches.filter(isFinished);
  const recentResults = [...finished, ...(yesterdayQ.data?.matches.filter(isFinished) ?? [])];
  // Only future kick-offs count: an unplayed match whose time has passed is late, not "next".
  const now = useNow(60_000);
  const nextKickoff = upcoming
    .filter((m) => m.hasTime && m.kickoff && Date.parse(m.kickoff) >= now - 60_000)
    .sort(byKickoff)[0];

  return (
    <>
      <PageHeader
        title="Overview"
        description={longDate(today)}
        actions={
          <RefreshIndicator
            updatedAt={todayQ.dataUpdatedAt}
            fetching={todayQ.isFetching}
            onRefresh={() => {
              void todayQ.refetch();
              void yesterdayQ.refetch();
            }}
          />
        }
      />

      {/* KPI row: today's numbers, all from the same list so they agree with the sections below. */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {todayQ.isPending ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[104px] rounded-2xl" />)
        ) : todayQ.isError && !todayQ.data ? (
          <div className="col-span-full rounded-2xl border border-line bg-surface">
            <ErrorState error={todayQ.error} onRetry={() => void todayQ.refetch()} compact />
          </div>
        ) : (
          <>
            <StatTile label="Live now" value={number(live.length)} icon={Radio} tone={live.length ? 'live' : 'default'} hint={live.length ? 'Matches in play' : 'No match in play'} />
            <StatTile label="Matches today" value={number(matches.length)} icon={ListOrdered} hint="In your time zone" />
            <StatTile label="Finished" value={number(finished.length)} icon={CheckCircle2} hint="Results in today" />
            <StatTile
              label="Still to play"
              value={number(upcoming.length)}
              icon={CalendarClock}
              hint={nextKickoff ? `Next kick-off ${relative(nextKickoff.kickoff)}` : 'No more kick-offs today'}
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {/* Live now */}
          <section aria-labelledby="live-heading">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="live-heading" className="text-lg font-semibold text-ink">Live now</h2>
              <SectionLink to="/live">All live scores</SectionLink>
            </div>
            <QueryState
              query={todayQ}
              loading={<SkeletonRows rows={3} />}
              isEmpty={() => live.length === 0}
              empty={
                <div className="rounded-2xl border border-line bg-surface">
                  <EmptyState
                    compact
                    icon={Radio}
                    title="No matches in play right now"
                    description={nextKickoff ? `Next kick-off ${relative(nextKickoff.kickoff)}: ${nextKickoff.home.name} vs ${nextKickoff.away.name}.` : undefined}
                  />
                </div>
              }
            >
              {() => (
                <div className="grid gap-3 md:grid-cols-2">
                  {top(live, 6).map((m) => (
                    <MatchCard key={m.id} match={m} />
                  ))}
                </div>
              )}
            </QueryState>
          </section>

          {/* Coming up */}
          <section aria-labelledby="upcoming-heading">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="upcoming-heading" className="text-lg font-semibold text-ink">Coming up today</h2>
              <SectionLink to="/fixtures">All fixtures</SectionLink>
            </div>
            <QueryState
              query={todayQ}
              isEmpty={() => upcoming.length === 0}
              empty={
                <div className="rounded-2xl border border-line bg-surface">
                  <EmptyState compact title="No more matches today" action={<SectionLink to={`/fixtures?date=${addDays(today, 1)}`}>See tomorrow</SectionLink>} />
                </div>
              }
            >
              {() => <MatchList matches={top(upcoming, 10).sort(byKickoff)} />}
            </QueryState>
          </section>

          {/* Latest results */}
          <section aria-labelledby="results-heading">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="results-heading" className="text-lg font-semibold text-ink">Latest results</h2>
              <SectionLink to={`/fixtures?date=${addDays(today, -1)}`}>Yesterday</SectionLink>
            </div>
            <QueryState
              query={yesterdayQ}
              isEmpty={() => recentResults.length === 0}
              empty={
                <div className="rounded-2xl border border-line bg-surface">
                  <EmptyState compact title="No results yet" description="Finished matches from today and yesterday appear here." />
                </div>
              }
            >
              {() => <MatchList matches={top(recentResults, 10).sort((a, b) => byKickoff(b, a))} showDate />}
            </QueryState>
          </section>
        </div>

        {/* Default competition snapshot */}
        <div className="min-w-0 space-y-6">
          <Card
            flush
            title={
              <span className="flex items-center gap-2">
                <Trophy className="size-4 text-muted" aria-hidden />
                {active?.name ?? 'League table'}
              </span>
            }
            subtitle={active?.currentRound && active.totalRounds ? `Round ${active.currentRound} of ${active.totalRounds}` : undefined}
            action={competitionId ? <SectionLink to={`/leagues/${competitionId}`}>Full table</SectionLink> : undefined}
          >
            <QueryState
              query={standingsQ}
              loading={<SkeletonRows rows={6} className="p-4" />}
              compact
              isEmpty={(s) => !s.groups[0]?.rows.length}
              empty={<EmptyState compact title="No table available" description="This competition has no league table right now." />}
            >
              {(s) => (
                <StandingsTable compact rows={s.groups[0]!.rows.slice(0, 8)} legend={s.legend} caption={`${active?.name ?? 'League'} table, top 8`} />
              )}
            </QueryState>
          </Card>

          <QueryState query={leadersQ} loading={<Skeleton className="h-80 rounded-2xl" />} compact>
            {(l) => <LeadersList title="Top scorers" unit="goals" entries={l.goals} limit={5} />}
          </QueryState>
        </div>
      </div>
    </>
  );
}
