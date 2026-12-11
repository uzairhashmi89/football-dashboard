import clsx from 'clsx';
import { RefreshCw } from 'lucide-react';
import { secondsAgo } from '../../lib/format';
import { useNow } from '../../lib/hooks';

interface RefreshIndicatorProps {
  updatedAt: number;
  fetching: boolean;
  onRefresh: () => void;
  note?: string;
}

/** "Updated 12s ago" plus a manual refresh button. */
export function RefreshIndicator({ updatedAt, fetching, onRefresh, note }: RefreshIndicatorProps) {
  const now = useNow(1000);
  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <span aria-live="polite" title={note}>
        {fetching ? 'Updating…' : updatedAt ? `Updated ${secondsAgo(updatedAt, now)}` : ''}
      </span>
      <button
        type="button"
        onClick={onRefresh}
        disabled={fetching}
        className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-60"
        aria-label="Refresh now"
      >
        <RefreshCw className={clsx('size-4', fetching && 'animate-spin')} aria-hidden />
      </button>
    </div>
  );
}
