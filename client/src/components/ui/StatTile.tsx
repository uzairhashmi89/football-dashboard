import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface StatTileProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: 'default' | 'live';
  className?: string;
}

/** A headline number: label (sentence case), value, optional hint. */
export function StatTile({ label, value, hint, icon: Icon, tone = 'default', className }: StatTileProps) {
  return (
    <div className={clsx('rounded-2xl border border-line bg-surface p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        {Icon && <Icon aria-hidden className={clsx('size-4', tone === 'live' ? 'text-live' : 'text-muted')} />}
      </div>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
