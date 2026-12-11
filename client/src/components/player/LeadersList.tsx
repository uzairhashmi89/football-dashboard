import type { LeaderEntry } from '@fd/shared';
import { Link } from 'react-router-dom';
import { Crest } from '../ui/Crest';
import { EmptyState } from '../ui/EmptyState';

interface LeadersListProps {
  title: string;
  unit: string;
  entries: LeaderEntry[];
  limit?: number;
}

/** Ranked list: name, a thin bar relative to the leader (one hue), and the figure. */
export function LeadersList({ title, unit, entries, limit = 10 }: LeadersListProps) {
  const top = entries.slice(0, limit);
  const max = top[0]?.value ?? 0;
  return (
    <section className="rounded-2xl border border-line bg-surface">
      <h3 className="px-4 pt-4 text-[15px] font-semibold text-ink sm:px-5">{title}</h3>
      {top.length === 0 ? (
        <EmptyState compact title="No data yet" description="The API has no figures for this category." />
      ) : (
        <ol className="space-y-0.5 p-2 sm:p-3">
          {top.map((e, i) => (
            <li key={`${e.player.id}-${i}`}>
              <Link to={`/players/${e.player.id}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface-2">
                <span className="tabular w-5 text-right text-xs text-muted">{i + 1}</span>
                <Crest src={e.player.image} name={e.player.name} size="md" rounded />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-ink">{e.player.name}</span>
                  </span>
                  <span className="flex items-center gap-1 text-xs text-muted">
                    <Crest src={e.team.shield} name={e.team.name} size="xs" className="!size-4" />
                    <span className="truncate">{e.team.name}</span>
                  </span>
                  <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-2">
                    <span className="block h-full rounded-full bg-series-1" style={{ width: `${max ? (e.value / max) * 100 : 0}%` }} />
                  </span>
                </span>
                <span className="tabular w-8 text-right text-sm font-semibold text-ink" aria-label={`${e.value} ${unit}`}>
                  {e.value}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
