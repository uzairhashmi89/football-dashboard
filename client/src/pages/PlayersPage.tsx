import { Info, UserRound } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { CompetitionPicker, useActiveCompetition } from '../components/competition/CompetitionPicker';
import { PageHeader } from '../components/layout/PageHeader';
import { LeadersList } from '../components/player/LeadersList';
import { QueryState } from '../components/QueryState';
import { SquadTable } from '../components/team/SquadTable';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Select } from '../components/ui/Select';
import { Skeleton, SkeletonCards, SkeletonRows } from '../components/ui/Skeleton';
import { TabPanel, Tabs } from '../components/ui/Tabs';
import { useDocumentTitle } from '../lib/hooks';
import { useCompetitionTeams, useLeaders, useTeamSquad } from '../lib/queries';

type View = 'leaders' | 'squads';
const VIEWS: { value: View; label: string }[] = [
  { value: 'leaders', label: 'League leaders' },
  { value: 'squads', label: 'Browse squads' },
];

export default function PlayersPage() {
  useDocumentTitle('Players');
  const [params, setParams] = useSearchParams();
  const view: View = params.get('view') === 'squads' ? 'squads' : 'leaders';
  const { competitions, active, id, query: compQ } = useActiveCompetition(params.get('comp'));

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Players"
        description={active ? `Player statistics in ${active.name}` : 'Player profiles and statistics'}
        actions={
          <CompetitionPicker competitions={competitions} value={id} loading={compQ.isPending} onChange={(v) => update({ comp: v, team: null })} />
        }
      />
      <p className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-muted">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        The BeSoccer API has no player search, so players are found through league leader boards or club squads. Select a player to open their profile.
      </p>
      <Tabs label="Ways to find players" items={VIEWS} value={view} onChange={(v) => update({ view: v === 'leaders' ? null : v })} />
      <TabPanel value={view}>
        {compQ.isSuccess && !id ? (
          <EmptyState icon={UserRound} title="No competitions in your plan" />
        ) : view === 'leaders' ? (
          <LeadersView competitionId={id} />
        ) : (
          <SquadsView competitionId={id} teamId={params.get('team')} onTeam={(t) => update({ team: t })} />
        )}
      </TabPanel>
    </>
  );
}

function LeadersView({ competitionId }: { competitionId?: string }) {
  const q = useLeaders(competitionId);
  return (
    <QueryState
      query={q}
      loading={<SkeletonCards count={4} className="!grid-cols-1 md:!grid-cols-2" />}
      isEmpty={(l) => !l.goals.length && !l.assists.length}
      empty={<EmptyState icon={UserRound} title="No player statistics yet" />}
    >
      {(l) => (
        <div className="grid gap-4 md:grid-cols-2">
          <LeadersList title="Top scorers" unit="goals" entries={l.goals} />
          <LeadersList title="Assists" unit="assists" entries={l.assists} />
          <LeadersList title="Yellow cards" unit="yellow cards" entries={l.yellow_cards} />
          <LeadersList title="Red cards" unit="red cards" entries={l.red_cards} />
        </div>
      )}
    </QueryState>
  );
}

function SquadsView({ competitionId, teamId, onTeam }: { competitionId?: string; teamId: string | null; onTeam: (id: string) => void }) {
  const teamsQ = useCompetitionTeams(competitionId);
  const teams = teamsQ.data ?? [];
  const team = teams.find((t) => t.id === teamId) ?? teams[0];
  const squadQ = useTeamSquad(team?.id, competitionId, Boolean(team));

  return (
    <div className="space-y-4">
      {teamsQ.isPending ? (
        <Skeleton className="h-9 w-64" />
      ) : (
        <Select
          label="Team"
          value={team?.id ?? ''}
          options={teams.map((t) => ({ value: t.id, label: t.name }))}
          onChange={onTeam}
          className="w-full sm:w-64"
          disabled={!teams.length}
        />
      )}
      <QueryState
        query={squadQ}
        loading={<SkeletonRows rows={12} />}
        idle={teamsQ.isSuccess && !team ? <EmptyState title="No teams found for this competition" /> : <SkeletonRows rows={12} />}
        isEmpty={(s) => s.length === 0}
        empty={<EmptyState icon={UserRound} title="No squad data for this team" />}
      >
        {(squad) => (
          <Card flush title={team?.name} subtitle="Select a player for their full profile">
            <SquadTable players={squad} caption={`${team?.name ?? 'Team'} squad`} />
          </Card>
        )}
      </QueryState>
    </div>
  );
}
