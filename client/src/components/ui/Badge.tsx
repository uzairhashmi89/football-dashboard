import clsx from 'clsx';
import type { ReactNode } from 'react';

type Variant = 'neutral' | 'accent' | 'live' | 'outline';

const VARIANTS: Record<Variant, string> = {
  neutral: 'bg-surface-2 text-muted',
  accent: 'bg-accent-soft text-accent',
  live: 'bg-live-soft text-live',
  outline: 'border border-line text-muted',
};

export function Badge({ children, variant = 'neutral', className }: { children: ReactNode; variant?: Variant; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap', VARIANTS[variant], className)}>
      {children}
    </span>
  );
}

export function LiveDot({ className }: { className?: string }) {
  return <span aria-hidden className={clsx('live-dot inline-block size-2 shrink-0 rounded-full bg-live', className)} />;
}
