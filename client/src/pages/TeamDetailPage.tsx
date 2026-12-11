import type { Match, StandingRow, TeamDetail } from '@fd/shared';
import { ExternalLink, MapPin, Shirt, Trophy, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { GoalsByIntervalChart } from '../components/charts/GoalsByIntervalChart';
import { PositionChart } from '../components/charts/PositionChart';
import { PageHeader } from '../components/layout/PageHeader';
import { MatchList } from '../components/match/MatchList';
import { QueryState } from '../components/QueryState';
import { FormPills } from '../components/standings/FormPills';
import { StandingsTable } from '../components/standings/StandingsTable';
import { RecordBar } from '../components/team/RecordBar';
import { SquadTable } from '../components/team/SquadTable';
import { Card } from '../components/ui/Card';
import { Crest } from '../components/ui/Crest';
import { EmptyState } from '../components/ui/EmptyState';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Skeleton, SkeletonRows } from '../components/ui/Skeleton';
import { StatTile } from '../components/ui/StatTile';
import { TabPanel, Tabs } from '../components/ui/Tabs';
import { countryName, number, shortDate } from '../lib/format';
import { useDocumentTitle } from '../lib/hooks';
import { isFinished, isLive, isUpcoming } from '../lib/match';
import { useTeam, useTeamMatches, useTeamSquad, useTeamStats } from '../lib/queries';

type Tab = 'overview' | 'squad' | 'matches' | 'stats';
const TABS: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'squad', label: 'Squad' },
  { value: 'matches', label: 'Matches' },
  { value: 'stats', label: 'Stats' },
];

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

export default function TeamDetailPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab') as Tab | null;
  const tab: Tab = rawTab && TABS.some((t) => t.value === rawTab) ? rawTab : 'overview';
  const teamQ = useTeam(id);
  useDocumentTitle(teamQ.data?.name ?? 'Team');

  return (
    <QueryState
      query={teamQ}
      loading={
        <div className="space-y-4">
          <Skeleton className="h-20 w-full max-w-md rounded-2xl" />
          <SkeletonRows rows={8} />
        </div>
      }
    >
      {(team) => {
        const position = team.tableSnippet.find((r) => r.team.id === team.id)?.position ?? null;
        return (
          <>
            <PageHeader
              media={<Crest src={team.shield} name={team.name} size="xl" />}
              title={team.name}
              description={
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {team.coreCompetition && (
                    <Link to={`/leagues/${team.coreCompetition.id}`} className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                      <Trophy className="size-3.5" aria-hidden />
                      {position ? `${ordinal(position)} in ` : ''}
                      {team.coreCompetition.name}
                    </Link>
                  )}
                  {team.coach && (
                    <span className="inline-flex items-center gap-1">
                      <UserRound className="size-3.5" aria-hidden /> {team.coach}
                    </span>
                  )}
                  {(team.city || team.country) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden /> {[team.city, team.country ?? countryName(team.countryCode)].filter(Boolean).join(', ')}
                    </span>
                  )}
                </span>
              }
            />
            <Tabs label="Team sections" items={TABS} value={tab} onChange={(t) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })} />
            <TabPanel value={tab}>
              {tab === 'overview' && <OverviewTab team={team} />}
              {tab === 'squad' && <SquadTab team={team} />}
              {tab === 'matches' && <MatchesTab team={team} />}
              {tab === 'stats' && <StatsTab team={team} />}
            </TabPanel>
          </>
        );
      }}
    </QueryState>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  );
}

function OverviewTab({ team }: { team: TeamDetail }) {
  const tableRows: StandingRow[] = team.tableSnippet.map((r) => ({
    position: r.position,
    team: { ...r.team, countryCode: null },
    played: r.wins + r.draws + r.losses,
    wins: r.wins,
    draws: r.draws,
    losses: r.losses,
    goalsFor: r.goalsFor,
    goalsAgainst: r.goalsAgainst,
    goalDifference: r.goalsFor - r.goalsAgainst,
    points: r.points,
    form: [],
    mark: null,
    direction: null,
  }));

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="min-w-0 space-y-6 xl:col-span-2">
        <Card title="Recent form" subtitle="Latest league results" flush>
          {team.recentForm.length === 0 ? (
            <EmptyState compact title="No recent results" />
          ) : (
            <ul className="divide-y divide-line">
              {team.recentForm.map((f) => (
                <li key={f.matchId} className="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-5">
                  <span className="tabular w-14 shrink-0 text-xs text-muted">{shortDate(f.kickoff)}</span>
                  <span className="w-8 shrink-0 text-xs text-muted">{f.venue === 'home' ? 'Home' : 'Away'}</span>
                  <Crest src={f.opponent.shield} name={f.opponent.name} size="xs" />
                  {f.opponent.id ? (
                    <Link to={`/teams/${f.opponent.id}`} className="min-w-0 flex-1 truncate text-ink hover:underline">
                      {f.opponent.name}
                    </Link>
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-ink">{f.opponent.name}</span>
                  )}
                  <span className="tabular font-semibold text-ink">
                    {f.score.home ?? '–'}–{f.score.away ?? '–'}
                  </span>
                  <FormPills form={[f.result]} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {team.progression && team.progression.points.length > 1 && (
          <PositionChart
            points={team.progression.points}
            maxPosition={team.progression.maxPosition}
            competition={team.coreCompetition?.name ?? 'League'}
          />
        )}
      </div>

      <div className="min-w-0 space-y-6">
        {tableRows.length > 0 && (
          <Card
            flush
            title="League table"
            subtitle={
              team.coreCompetition?.currentRound
                ? `Round ${team.coreCompetition.currentRound}${team.progression?.totalRounds ? ` of ${team.progression.totalRounds}` : ''}`
                : undefined
            }
            action={
              team.coreCompetition ? (
                <Link to={`/leagues/${team.coreCompetition.id}`} className="text-sm font-medium text-muted hover:text-ink">
                  Full table
                </Link>
              ) : undefined
            }
          >
            <StandingsTable compact rows={tableRows} legend={[]} caption={`League table around ${team.name}`} highlightTeamId={team.id} />
          </Card>
        )}

        <Card title="Club">
          <dl className="divide-y divide-line">
            <Fact label="Full name" value={team.fullName} />
            <Fact label="Founded" value={team.founded} />
            <Fact label="Coach" value={team.coach} />
            <Fact label="President" value={team.chairman} />
            <Fact
              label="Colours"
              value={
                team.colors.length ? (
                  <span className="inline-flex gap-1">
                    {team.colors.map((c) => (
                      <span key={c} className="size-4 rounded-full border border-line" style={{ background: c }} title={c} />
                    ))}
                  </span>
                ) : null
              }
            />
            <Fact
              label="Website"
              value={
                team.website ? (
                  <a href={team.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
                    {team.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ) : null
              }
            />
          </dl>
        </Card>

        {team.stadium && (
          <Card flush>
            {team.stadium.image && (
              <img src={team.stadium.image} alt={`${team.stadium.name}`} loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/9] w-full rounded-t-2xl object-cover" />
            )}
            <div className="p-4 sm:p-5">
              <p className="font-semibold text-ink">{team.stadium.name}</p>
              {team.stadium.address && <p className="text-sm text-muted">{team.stadium.address}</p>}
              <dl className="mt-2 divide-y divide-line">
                <Fact label="Capacity" value={team.stadium.seats ? number(team.stadium.seats) : null} />
                <Fact label="Opened" value={team.stadium.built} />
                <Fact label="Pitch" value={team.stadium.size} />
                <Fact label="Surface" value={team.stadium.surface} />
              </dl>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function SquadTab({ team }: { team: TeamDetail }) {
  const q = useTeamSquad(team.id, team.coreCompetition?.id);
  return (
    <QueryState
      query={q}
      loading={<SkeletonRows rows={12} />}
      isEmpty={(s) => s.length === 0}
      empty={<EmptyState icon={Shirt} title="No squad data" description="The API returned no squad for this team and season." />}
    >
      {(squad) => {
        const ages = squad.map((p) => p.age).filter((a): a is number => a !== null);
        const scorer = [...squad].sort((a, b) => b.goals - a.goals)[0];
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <StatTile label="Squad size" value={squad.length} />
              <StatTile label="Average age" value={ages.length ? (ages.reduce((s, a) => s + a, 0) / ages.length).toFixed(1) : '–'} />
              <StatTile
                className="col-span-2 md:col-span-1"
                label="Top scorer"
                value={scorer && scorer.goals > 0 ? scorer.name : '–'}
                hint={scorer && scorer.goals > 0 ? `${scorer.goals} goals in ${scorer.appearances} appearances` : undefined}
              />
            </div>
            <Card flush title="Players" subtitle={team.coreCompetition ? `${team.coreCompetition.name} season stats` : undefined}>
              <SquadTable players={squad} caption={`${team.name} squad`} />
            </Card>
          </div>
        );
      }}
    </QueryState>
  );
}

function MatchesTab({ team }: { team: TeamDetail }) {
  const q = useTeamMatches(team.id);
  const [view, setView] = useState<'results' | 'upcoming'>('results');
  return (
    <QueryState query={q} loading={<SkeletonRows rows={10} />} isEmpty={(g) => g.every((x) => x.matches.length === 0)} empty={<EmptyState title="No matches this season" />}>
      {(groups) => {
        const all: Match[] = groups.flatMap((g) => g.matches);
        const results = all.filter((m) => isFinished(m) || isLive(m)).sort((a, b) => (b.kickoff ?? '').localeCompare(a.kickoff ?? ''));
        const upcoming = all.filter((m) => isUpcoming(m) || m.status === 'postponed').sort((a, b) => (a.kickoff ?? '').localeCompare(b.kickoff ?? ''));
        const list = view === 'results' ? results : upcoming;
        return (
          <div className="space-y-4">
            <SegmentedControl
              label="Matches"
              value={view}
              onChange={setView}
              options={[
                { value: 'results', label: 'Results', count: results.length },
                { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
              ]}
            />
            {list.length === 0 ? (
              <Card>
                <EmptyState compact title={view === 'results' ? 'No results yet this season' : 'No upcoming matches scheduled'} />
              </Card>
            ) : (
              <Card flush>
                <MatchList matches={list} grouped={false} showDate showCompetition />
              </Card>
            )}
          </div>
        );
      }}
    </QueryState>
  );
}

function StatsTab({ team }: { team: TeamDetail }) {
  const q = useTeamStats(team.id);
  return (
    <QueryState query={q} loading={<SkeletonRows rows={10} />}>
      {(stats) => (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {stats.competitions.map((c) => (
              <Card
                key={c.id}
                title={
                  <span className="flex items-center gap-2">
                    <Crest src={c.logo} name={c.name} size="xs" />
                    {c.name}
                  </span>
                }
                subtitle={c.points !== null ? `${c.points} ${c.points === 1 ? 'point' : 'points'} · ${c.overall.played} played${c.remaining ? ` · ${c.remaining} to play` : ''}` : `${c.overall.played} played`}
              >
                <div className="space-y-3">
                  <RecordBar label="Overall" record={c.overall} />
                  <RecordBar label="Home" record={c.home} />
                  <RecordBar label="Away" record={c.away} />
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            {stats.goalsByInterval.length > 0 && <GoalsByIntervalChart data={stats.goalsByInterval} total={stats.totalGoals} />}
            {stats.body && (
              <Card title="Squad profile" subtitle="Team average compared with the competition average">
                <dl className="divide-y divide-line">
                  <Comparison label="Age" unit="years" team={stats.body.avgAge} league={stats.body.leagueAvgAge} />
                  <Comparison label="Height" unit="cm" team={stats.body.avgHeight} league={stats.body.leagueAvgHeight} />
                  <Comparison label="Weight" unit="kg" team={stats.body.avgWeight} league={stats.body.leagueAvgWeight} />
                </dl>
              </Card>
            )}
          </div>
        </div>
      )}
    </QueryState>
  );
}

function Comparison({ label, unit, team, league }: { label: string; unit: string; team: number | null; league: number | null }) {
  if (team === null) return null;
  const diff = league !== null ? team - league : null;
  return (
    <div className="flex items-center justify-between gap-4 py-3 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">
        <span className="tabular font-semibold text-ink">
          {team.toFixed(1)} {unit}
        </span>
        {diff !== null && (
          <span className="tabular block text-xs text-muted">
            {diff >= 0 ? '+' : '−'}
            {Math.abs(diff).toFixed(1)} vs competition ({league!.toFixed(1)})
          </span>
        )}
      </dd>
    </div>
  );
}
