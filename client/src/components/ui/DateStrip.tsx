import clsx from 'clsx';
import { CalendarDays } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { addDays, dayLabel, fromKey, todayKey } from '../../lib/format';

interface DateStripProps {
  value: string;
  onChange: (date: string) => void;
  /** Days before / after today shown as pills. */
  before?: number;
  after?: number;
}

/** Horizontal day picker (today −3 … +7) plus a date input for any other day. */
export function DateStrip({ value, onChange, before = 3, after = 7 }: DateStripProps) {
  const today = todayKey();
  const days = Array.from({ length: before + after + 1 }, (_, i) => addDays(today, i - before));
  const selectedRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [value]);

  return (
    <div className="flex items-center gap-2">
      <div className="scrollbar-none flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-0.5" role="group" aria-label="Choose a day">
        {days.map((d) => {
          const selected = d === value;
          const date = fromKey(d);
          return (
            <button
              key={d}
              ref={selected ? selectedRef : undefined}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(d)}
              className={clsx(
                'flex min-w-14 shrink-0 flex-col items-center rounded-xl border px-2.5 py-1.5 text-xs transition-colors',
                selected ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink',
              )}
            >
              <span className="font-medium">{d === today ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <span className={clsx('tabular text-sm font-semibold', !selected && 'text-ink')}>{date.getDate()}</span>
            </button>
          );
        })}
      </div>
      <label className="relative inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink">
        <CalendarDays className="size-4" aria-hidden />
        <span className="sr-only">Pick another date ({dayLabel(value, { long: true })})</span>
        <input
          type="date"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
