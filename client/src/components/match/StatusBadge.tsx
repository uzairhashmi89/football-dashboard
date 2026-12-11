import type { Match } from '@fd/shared';
import clsx from 'clsx';
import { LiveDot } from '../ui/Badge';
import { isLive, STATUS_LABEL, statusText } from '../../lib/match';

/** Kick-off time, live minute or final state, with an accessible label. */
export function StatusBadge({ match, className }: { match: Match; className?: string }) {
  const live = isLive(match);
  const text = statusText(match);
  return (
    <span
      className={clsx(
        'tabular inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap',
        live ? 'text-live' : match.status === 'scheduled' ? 'text-ink' : 'text-muted',
        className,
      )}
      title={STATUS_LABEL[match.status]}
    >
      {live && <LiveDot />}
      <span>{text}</span>
      <span className="sr-only">{live ? `, ${STATUS_LABEL[match.status]}` : ''}</span>
    </span>
  );
}
