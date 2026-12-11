import { Search, Shield } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CompetitionPicker, useActiveCompetition } from '../components/competition/CompetitionPicker';
import { PageHeader } from '../components/layout/PageHeader';
import { QueryState } from '../components/QueryState';
import { TeamGrid } from '../components/team/TeamGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonCards } from '../components/ui/Skeleton';
import { useDocumentTitle } from '../lib/hooks';
import { useCompetitionTeams } from '../lib/queries';

export default function TeamsPage() {
  useDocumentTitle('Teams');
  const [params, setParams] = useSearchParams();
  const { competitions, active, id, query: compQ } = useActiveCompetition(params.get('comp'));
  const teamsQ = useCompetitionTeams(id);
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();

  return (
    <>
      <PageHeader
        title="Teams"
        description={active ? `Clubs in ${active.name}` : 'Browse clubs by competition'}
        actions={
          <>
            <CompetitionPicker
              competitions={competitions}
              value={id}
              loading={compQ.isPending}
              onChange={(v) => setParams(new URLSearchParams({ comp: v }), { replace: true })}
            />
            <label className="relative w-full sm:w-56">
              <span className="sr-only">Filter teams by name</span>
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter teams…"
                className="h-9 w-full rounded-lg border border-line bg-surface pr-3 pl-8 text-sm text-ink placeholder:text-muted"
              />
            </label>
          </>
        }
      />
      {compQ.isSuccess && !id ? (
        <EmptyState icon={Shield} title="No competitions in your plan" />
      ) : (
        <QueryState
          query={teamsQ}
          loading={<SkeletonCards count={10} className="!grid-cols-2 sm:!grid-cols-3 lg:!grid-cols-4 xl:!grid-cols-5" />}
          isEmpty={(teams) => teams.filter((t) => t.name.toLowerCase().includes(term)).length === 0}
          empty={<EmptyState icon={Shield} title={term ? `No team matches “${search}”` : 'No teams found for this competition'} />}
        >
          {(teams) => <TeamGrid teams={teams.filter((t) => !term || t.name.toLowerCase().includes(term) || t.fullName?.toLowerCase().includes(term))} />}
        </QueryState>
      )}
    </>
  );
}
