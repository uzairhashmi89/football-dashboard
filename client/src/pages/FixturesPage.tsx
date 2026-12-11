import { CalendarX2, FilterX } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { MatchList } from '../components/match/MatchList';
import { QueryState } from '../components/QueryState';
import { Button } from '../components/ui/Button';
import { DateStrip } from '../components/ui/DateStrip';
import { EmptyState } from '../components/ui/EmptyState';
import { MultiSelect } from '../components/ui/MultiSelect';
import { RefreshIndicator } from '../components/ui/RefreshIndicator';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { dayLabel, isDateKey, longDate, todayKey } from '../lib/format';
import { useDocumentTitle } from '../lib/hooks';
import { groupByCompetition, isFinished, isLive, isUpcoming } from '../lib/match';
import { useMatchesByDate } from '../lib/queries';

type StatusFilter = 'all' | 'upcoming' | 'live' | 'finished';
const STATUS_FILTERS: StatusFilter[] = ['all', 'upcoming', 'live', 'finished'];

export default function FixturesPage() {
  useDocumentTitle('Fixtures');
  const [params, setParams] = useSearchParams();
  const rawDate = params.get('date');
  const date = isDateKey(rawDate) ? rawDate : todayKey();
  const selected = params.get('comp')?.split(',').filter(Boolean) ?? [];
  const rawStatus = params.get('status') as StatusFilter | null;
  const status: StatusFilter = rawStatus && STATUS_FILTERS.includes(rawStatus) ? rawStatus : 'all';

  const q = useMatchesByDate(date);
  const all = q.data?.date === date ? q.data.matches : (q.data?.matches ?? []);
  const groups = groupByCompetition(all);
  const inCompetitions = selected.length ? all.filter((m) => selected.includes(m.competition.leagueId ?? m.competition.id ?? '')) : all;
  const counts = {
    all: inCompetitions.length,
    upcoming: inCompetitions.filter(isUpcoming).length,
    live: inCompetitions.filter(isLive).length,
    finished: inCompetitions.filter(isFinished).length,
  };
  const visible = inCompetitions.filter((m) =>
    status === 'upcoming' ? isUpcoming(m) : status === 'live' ? isLive(m) : status === 'finished' ? isFinished(m) : true,
  );
  const filtered = selected.length > 0 || status !== 'all';

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Fixtures & results"
        description={`${longDate(date)}${q.data ? ` · ${all.length} matches` : ''}`}
        actions={<RefreshIndicator updatedAt={q.dataUpdatedAt} fetching={q.isFetching} onRefresh={() => void q.refetch()} />}
      />

      {/* One filter row scoping everything below: date first, then competition and status. */}
      <div className="mb-4 space-y-3">
        <DateStrip value={date} onChange={(d) => update({ date: d === todayKey() ? null : d, comp: null })} />
        <div className="flex flex-wrap items-center gap-2">
          <MultiSelect
            label="Competitions"
            allLabel="All competitions"
            options={groups.map((g) => ({ value: g.key, label: g.name, hint: String(g.matches.length) }))}
            selected={selected}
            onChange={(v) => update({ comp: v.join(',') || null })}
          />
          <SegmentedControl
            label="Match status"
            value={status}
            onChange={(v) => update({ status: v === 'all' ? null : v })}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'upcoming', label: 'Upcoming', count: counts.upcoming },
              ...(counts.live ? [{ value: 'live' as const, label: 'Live', count: counts.live }] : []),
              { value: 'finished', label: 'Results', count: counts.finished },
            ]}
          />
        </div>
      </div>

      <QueryState
        query={q}
        isEmpty={() => visible.length === 0}
        empty={
          <div className="rounded-2xl border border-line bg-surface">
            {filtered && all.length > 0 ? (
              <EmptyState
                icon={FilterX}
                title="No matches match these filters"
                action={
                  <Button size="sm" onClick={() => update({ comp: null, status: null })}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState icon={CalendarX2} title={`No matches on ${dayLabel(date).toLowerCase() === 'today' ? 'today' : dayLabel(date, { long: true })}`} description="Pick another day above." />
            )}
          </div>
        }
      >
        {() => <MatchList matches={visible} />}
      </QueryState>
    </>
  );
}
