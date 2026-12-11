import type { CompetitionPhase } from '@fd/shared';
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CompetitionPicker, useActiveCompetition } from '../components/competition/CompetitionPicker';
import { PageHeader } from '../components/layout/PageHeader';
import { MatchList } from '../components/match/MatchList';
import { LeadersList } from '../components/player/LeadersList';
import { QueryState } from '../components/QueryState';
import { StandingsLegendKey, StandingsTable } from '../components/standings/StandingsTable';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Crest } from '../components/ui/Crest';
import { EmptyState } from '../components/ui/EmptyState';
import { Select } from '../components/ui/Select';
import { SkeletonCards, SkeletonRows } from '../components/ui/Skeleton';
import { TabPanel, Tabs } from '../components/ui/Tabs';
import { seasonLabel } from '../lib/format';
import { useDocumentTitle } from '../lib/hooks';
import { useCompetition, useCompetitionMatches, useLeaders, useStandings } from '../lib/queries';

type Tab = 'table' | 'matches' | 'leaders';
const TABS: { value: Tab; label: string }[] = [
  { value: 'table', label: 'Table' },
  { value: 'matches', label: 'Matches' },
  { value: 'leaders', label: 'Leaders' },
];

function phaseLabel(p: CompetitionPhase): string {
  if (p.name) return p.name;
  if (p.type === 'playoffs' || p.group === 'playoff') return 'Knockout stage';
  return `Group ${p.group}`;
}

export default function LeaguesPage() {
  const { id: paramId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { competitions, active, id, query: compQ } = useActiveCompetition(paramId);

  // /leagues → /leagues/:id once the default competition is known.
  useEffect(() => {
    if (!paramId && id) navigate(`/leagues/${id}`, { replace: true });
  }, [paramId, id, navigate]);

  const season = params.get('season') ?? undefined;
  const rawTab = params.get('tab') as Tab | null;
  const tab: Tab = rawTab && TABS.some((t) => t.value === rawTab) ? rawTab : 'table';
  const detailQ = useCompetition(id, season);
  const detail = detailQ.data;
  useDocumentTitle(detail?.name ?? active?.name ?? 'Leagues');

  const phases = detail?.phases ?? [];
  const currentPhase = phases.find((p) => p.isCurrent) ?? phases[0];
  const group = params.get('group') ?? currentPhase?.group;
  const phase = phases.find((p) => p.group === group) ?? currentPhase;
  const isKnockout = phase?.type === 'playoffs' || group === 'playoff';

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  if (compQ.isSuccess && !id) {
    return (
      <EmptyState icon={Trophy} title="No competitions in your plan" description="The API returned no contracted competitions (filter=my_leagues)." />
    );
  }

  const seasons = detail?.seasons ?? [];
  const seasonValue = season ?? detail?.year ?? seasons[0]?.year ?? '';

  return (
    <>
      <PageHeader
        media={<Crest src={detail?.logo ?? active?.logo} name={detail?.name ?? active?.name ?? 'League'} size="lg" />}
        title={detail?.name ?? active?.name ?? 'Leagues'}
        description={[
          seasonValue ? `Season ${seasonLabel(seasonValue)}` : null,
          phase?.currentRound && phase.totalRounds ? `Round ${phase.currentRound} of ${phase.totalRounds}` : null,
          phase?.totalTeams ? `${phase.totalTeams} teams` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <>
            <CompetitionPicker
              competitions={competitions}
              value={id}
              fallbackLabel={detail?.name}
              loading={compQ.isPending}
              onChange={(next) => navigate(`/leagues/${next}${tab !== 'table' ? `?tab=${tab}` : ''}`)}
            />
            {seasons.length > 1 && (
              <Select
                label="Season"
                hideLabel
                value={seasonValue}
                options={seasons.map((s) => ({ value: s.year, label: seasonLabel(s.year) }))}
                onChange={(v) => update({ season: v === seasons[0]?.year ? null : v, round: null, group: null })}
                className="w-32"
              />
            )}
            {phases.length > 1 && (
              <Select
                label="Phase"
                hideLabel
                value={group ?? ''}
                options={phases.map((p) => ({ value: p.group, label: phaseLabel(p) }))}
                onChange={(v) => update({ group: v, round: null })}
                className="w-44"
              />
            )}
          </>
        }
      />

      <Tabs label="League sections" items={TABS} value={tab} onChange={(t) => update({ tab: t === 'table' ? null : t })} />

      {tab === 'table' && (
        <TabPanel value="table">
          <StandingsPanel id={id} year={season} group={group} isKnockout={isKnockout} onShowMatches={() => update({ tab: 'matches' })} />
        </TabPanel>
      )}
      {tab === 'matches' && (
        <TabPanel value="matches">
          <MatchesPanel
            id={id}
            year={season}
            group={group}
            round={params.get('round') ? Number(params.get('round')) : undefined}
            totalRounds={phase?.totalRounds ?? null}
            onRound={(r) => update({ round: String(r) })}
          />
        </TabPanel>
      )}
      {tab === 'leaders' && (
        <TabPanel value="leaders">
          <LeadersPanel id={id} year={season} />
        </TabPanel>
      )}
    </>
  );
}

function StandingsPanel({ id, year, group, isKnockout, onShowMatches }: { id?: string; year?: string; group?: string; isKnockout: boolean; onShowMatches: () => void }) {
  const q = useStandings(id, { year, group });
  return (
    <QueryState
      query={q}
      loading={<SkeletonRows rows={12} />}
      isEmpty={(s) => s.groups.every((g) => g.rows.length === 0)}
      empty={
        <Card>
          <EmptyState
            icon={Trophy}
            title={isKnockout ? 'Knockout phase: no league table' : 'No table for this selection'}
            description="Knockout rounds and some cup competitions have no standings. The results are in the Matches tab."
            action={
              <Button size="sm" onClick={onShowMatches}>
                Show matches
              </Button>
            }
          />
        </Card>
      }
    >
      {(s) => (
        <div className="space-y-4">
          {s.groups.map((g) => (
            <Card key={g.group} flush title={s.groups.length > 1 ? (g.name ?? `Group ${g.group}`) : undefined}>
              <StandingsTable rows={g.rows} legend={s.legend} caption={`Standings${g.name ? `, ${g.name}` : ''}`} />
            </Card>
          ))}
          <StandingsLegendKey legend={s.legend} />
        </div>
      )}
    </QueryState>
  );
}

function MatchesPanel({
  id,
  year,
  group,
  round,
  totalRounds,
  onRound,
}: {
  id?: string;
  year?: string;
  group?: string;
  round?: number;
  totalRounds: number | null;
  onRound: (r: number) => void;
}) {
  const q = useCompetitionMatches(id, { year, group, round });
  const shownRound = round ?? q.data?.round ?? null;
  return (
    <div className="space-y-4">
      {shownRound !== null && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3 py-2">
          <Button variant="ghost" size="sm" disabled={shownRound <= 1} onClick={() => onRound(shownRound - 1)} aria-label="Previous round">
            <ChevronLeft className="size-4" aria-hidden /> <span className="hidden sm:inline">Previous</span>
          </Button>
          <p className="text-sm font-semibold text-ink" aria-live="polite">
            Round {shownRound}
            {totalRounds ? <span className="font-normal text-muted"> of {totalRounds}</span> : null}
          </p>
          <Button
            variant="ghost"
            size="sm"
            disabled={totalRounds !== null && shownRound >= totalRounds}
            onClick={() => onRound(shownRound + 1)}
            aria-label="Next round"
          >
            <span className="hidden sm:inline">Next</span> <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
      <QueryState
        query={q}
        isEmpty={(d) => d.matches.length === 0}
        empty={
          <Card>
            <EmptyState title="No matches for this round" description="The schedule for this round may not be published yet." />
          </Card>
        }
      >
        {(d) => (
          <Card flush>
            <MatchList matches={d.matches} grouped={false} showDate showStadium />
          </Card>
        )}
      </QueryState>
    </div>
  );
}

function LeadersPanel({ id, year }: { id?: string; year?: string }) {
  const q = useLeaders(id, { year });
  return (
    <QueryState
      query={q}
      loading={<SkeletonCards count={4} className="!grid-cols-1 md:!grid-cols-2" />}
      isEmpty={(l) => !l.goals.length && !l.assists.length && !l.yellow_cards.length && !l.red_cards.length}
      empty={
        <Card>
          <EmptyState title="No player statistics yet" description="Leader boards appear once the competition has played matches." />
        </Card>
      }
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
