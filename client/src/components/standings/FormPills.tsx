import type { FormResult } from '@fd/shared';
import clsx from 'clsx';

const STYLE: Record<FormResult, { cls: string; label: string; letter: string }> = {
  w: { cls: 'bg-win', label: 'Win', letter: 'W' },
  d: { cls: 'bg-draw', label: 'Draw', letter: 'D' },
  l: { cls: 'bg-loss', label: 'Loss', letter: 'L' },
};

/** Recent results as lettered pills (the letter carries the meaning, colour supports it). */
export function FormPills({ form, className }: { form: (FormResult | null)[]; className?: string }) {
  if (form.length === 0) return <span className="text-muted">–</span>;
  return (
    <span className={clsx('inline-flex gap-0.5', className)} aria-label={`Form: ${form.map((f) => (f ? STYLE[f].label : 'Unknown')).join(', ')}`}>
      {form.map((f, i) => (
        <span
          key={i}
          aria-hidden
          className={clsx(
            'inline-flex size-5 items-center justify-center rounded text-[10px] font-bold text-white',
            f ? STYLE[f].cls : 'bg-surface-3 text-muted',
          )}
        >
          {f ? STYLE[f].letter : '?'}
        </span>
      ))}
    </span>
  );
}
