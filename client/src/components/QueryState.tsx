import type { UseQueryResult } from '@tanstack/react-query';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { EmptyState } from './ui/EmptyState';
import { ErrorState } from './ui/ErrorState';
import { SkeletonRows } from './ui/Skeleton';

interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
  /** Shown while the first load is in progress. */
  loading?: ReactNode;
  /** Decides whether loaded data counts as "nothing to show". */
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  /** Shown while the query is disabled (e.g. waiting for a selection). Defaults to `loading`. */
  idle?: ReactNode;
  compact?: boolean;
}

/**
 * The one place that decides between loading, error, empty and content.
 * On refetch the previous content stays on screen (dimmed) instead of flashing a skeleton.
 */
export function QueryState<T>({ query, children, loading, isEmpty, empty, idle, compact }: QueryStateProps<T>) {
  const { data, error, isPending, isError, isFetching, isPlaceholderData, refetch, fetchStatus } = query;

  if (isPending && fetchStatus === 'idle' && idle !== undefined) return <>{idle}</>;
  if (isPending) return <>{loading ?? <SkeletonRows />}</>;
  if (isError && data === undefined) return <ErrorState error={error} onRetry={() => void refetch()} compact={compact} />;
  if (data === undefined) return null;
  if (isEmpty?.(data)) return <>{empty ?? <EmptyState title="Nothing to show" compact={compact} />}</>;

  return (
    <div aria-busy={isFetching} className={clsx('transition-opacity', isPlaceholderData && isFetching && 'opacity-50')}>
      {isError && (
        <p role="status" className="mb-3 rounded-lg bg-live-soft px-3 py-2 text-xs text-live">
          Showing the last data received: the latest refresh failed.
        </p>
      )}
      {children(data)}
    </div>
  );
}
