import type { Competition } from '@fd/shared';
import { useEffect } from 'react';
import { useCompetitions } from '../../lib/queries';
import { LAST_COMPETITION_KEY, readStorage, writeStorage } from '../../lib/storage';
import { Select } from '../ui/Select';
import { Skeleton } from '../ui/Skeleton';

/**
 * Picks the competition to show: the one in the URL, else the last one viewed,
 * else the first competition of the plan (`my_leagues`).
 */
export function useActiveCompetition(requested: string | null | undefined) {
  const query = useCompetitions();
  const list = query.data ?? [];
  const remembered = readStorage(LAST_COMPETITION_KEY);
  const active: Competition | undefined =
    list.find((c) => c.id === requested) ??
    (requested ? undefined : (list.find((c) => c.id === remembered) ?? list[0]));

  useEffect(() => {
    if (active) writeStorage(LAST_COMPETITION_KEY, active.id);
  }, [active]);

  // Unknown id in the URL (not in the plan list): still usable, the API decides.
  const id = active?.id ?? requested ?? undefined;
  return { query, competitions: list, active, id };
}

interface CompetitionPickerProps {
  competitions: Competition[];
  value: string | undefined;
  onChange: (id: string) => void;
  loading?: boolean;
  className?: string;
  /** Name to show when `value` is not in the plan list (e.g. a league opened by link). */
  fallbackLabel?: string | undefined;
}

export function CompetitionPicker({ competitions, value, onChange, loading, className, fallbackLabel }: CompetitionPickerProps) {
  if (loading) return <Skeleton className="h-9 w-56" />;
  const options = competitions.map((c) => ({
    value: c.id,
    label: c.country && c.country.length === 2 ? `${c.name} (${c.country.toUpperCase()})` : c.name,
  }));
  if (value && !options.some((o) => o.value === value)) options.unshift({ value, label: fallbackLabel ?? `Competition ${value}` });
  return (
    <Select
      label="Competition"
      hideLabel
      value={value ?? ''}
      options={options.length ? options : [{ value: '', label: 'No competitions' }]}
      onChange={onChange}
      className={className ?? 'w-full sm:w-64'}
      disabled={!options.length}
    />
  );
}
