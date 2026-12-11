import clsx from 'clsx';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface MultiSelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface MultiSelectProps {
  label: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  allLabel?: string;
}

/** A checklist dropdown built on <details> (keyboard and screen-reader friendly). */
export function MultiSelect({ label, options, selected, onChange, allLabel = 'All' }: MultiSelectProps) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ref.current?.open) ref.current.open = false;
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const toggle = (value: string) =>
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  const visible = options.filter((o) => o.label.toLowerCase().includes(filter.toLowerCase()));
  const summary =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? (options.find((o) => o.value === selected[0])?.label ?? '1 selected')
        : `${selected.length} selected`;

  return (
    <details ref={ref} className="group relative">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <span className="text-muted">{label}:</span>
        <span className="max-w-40 truncate font-medium">{summary}</span>
        <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="absolute z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface p-2 shadow-lg">
        {options.length > 8 && (
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter…"
            aria-label={`Filter ${label.toLowerCase()}`}
            className="mb-2 h-8 w-full rounded-md border border-line bg-surface-2 px-2 text-sm text-ink placeholder:text-muted"
          />
        )}
        <div className="max-h-72 overflow-y-auto">
          <button
            type="button"
            onClick={() => onChange([])}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-ink hover:bg-surface-2"
          >
            <Check className={clsx('size-4', selected.length ? 'invisible' : 'text-accent')} strokeWidth={3} aria-hidden />
            {allLabel}
          </button>
          {visible.map((o) => {
            const on = selected.includes(o.value);
            return (
              <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-surface-2">
                <input type="checkbox" checked={on} onChange={() => toggle(o.value)} className="size-4 accent-[var(--accent)]" />
                <span className="flex-1 truncate">{o.label}</span>
                {o.hint && <span className="tabular text-xs text-muted">{o.hint}</span>}
              </label>
            );
          })}
          {visible.length === 0 && <p className="px-2 py-3 text-sm text-muted">No match.</p>}
        </div>
      </div>
    </details>
  );
}
