import { Radio } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { MatchList } from '../components/match/MatchList';
import { QueryState } from '../components/QueryState';
import { EmptyState } from '../components/ui/EmptyState';
import { MultiSelect } from '../components/ui/MultiSelect';
import { RefreshIndicator } from '../components/ui/RefreshIndicator';
import { useDocumentTitle } from '../lib/hooks';
import { groupByCompetition } from '../lib/match';
import { useLiveMatches } from '../lib/queries';

export default function LivePage() {
  useDocumentTitle('Live scores');
  const [params, setParams] = useSearchParams();
  const selected = params.get('comp')?.split(',').filter(Boolean) ?? [];
  const q = useLiveMatches();
  const matches = q.data?.matches ?? [];
  const groups = groupByCompetition(matches);
  const visible = selected.length ? matches.filter((m) => selected.includes(m.competition.leagueId ?? m.competition.id ?? '')) : matches;

  const setSelected = (values: string[]) => {
    const next = new URLSearchParams(params);
    if (values.length) next.set('comp', values.join(','));
    else next.delete('comp');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title={
          <span className="inline-flex items-center gap-2">
            Live scores
            {matches.length > 0 && <span className="tabular rounded-full bg-live-soft px-2 py-0.5 text-sm font-semibold text-live">{matches.length}</span>}
          </span>
        }
        description="Refreshes every minute. The data provider caches live scores for about 90 seconds."
        actions={<RefreshIndicator updatedAt={q.dataUpdatedAt} fetching={q.isFetching} onRefresh={() => void q.refetch()} />}
      />

      {groups.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <MultiSelect
            label="Competitions"
            allLabel="All competitions"
            options={groups.map((g) => ({ value: g.key, label: g.name, hint: String(g.matches.length) }))}
            selected={selected}
            onChange={setSelected}
          />
        </div>
      )}

      <QueryState
        query={q}
        isEmpty={() => visible.length === 0}
        empty={
          <div className="rounded-2xl border border-line bg-surface">
            <EmptyState
              icon={Radio}
              title={matches.length ? 'No live matches in these competitions' : 'No matches in play right now'}
              description={matches.length ? 'Clear the competition filter to see all live matches.' : 'Live scores appear here as soon as matches kick off.'}
              action={
                <Link to="/fixtures" className="text-sm font-medium text-accent hover:underline">
                  See today's fixtures
                </Link>
              }
            />
          </div>
        }
      >
        {() => <MatchList matches={visible} />}
      </QueryState>
    </>
  );
}
