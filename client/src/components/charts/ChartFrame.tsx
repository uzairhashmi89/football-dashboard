import clsx from 'clsx';
import { useState, type ReactNode } from 'react';

interface ChartFrameProps {
  title: string;
  subtitle?: ReactNode;
  /** The chart itself. */
  chart: ReactNode;
  /** Accessible twin of the chart: the same values as a table. */
  table: ReactNode;
  className?: string;
}

/** Card for a chart with a "Chart | Table" switch, so no value is only reachable by hovering. */
export function ChartFrame({ title, subtitle, chart, table, className }: ChartFrameProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <figure className={clsx('rounded-2xl border border-line bg-surface', className)}>
      <figcaption className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-ink">{title}</p>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
        <div role="radiogroup" aria-label={`${title} view`} className="inline-flex shrink-0 rounded-lg border border-line bg-surface-2 p-0.5 text-xs">
          {(['chart', 'table'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={clsx('rounded-md px-2 py-1 font-medium capitalize', view === v ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}
            >
              {v}
            </button>
          ))}
        </div>
      </figcaption>
      <div className="p-4 pt-3 sm:p-5 sm:pt-3">{view === 'chart' ? chart : table}</div>
    </figure>
  );
}

/** Simple two-column table used as a chart's table view. */
export function ChartTable({ caption, headers, rows }: { caption: string; headers: [string, string]; rows: [ReactNode, ReactNode][] }) {
  return (
    <div className="max-h-64 overflow-y-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th scope="col" className="py-1.5 text-left font-medium">{headers[0]}</th>
            <th scope="col" className="py-1.5 text-right font-medium">{headers[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b], i) => (
            <tr key={i} className="border-b border-line last:border-0">
              <td className="tabular py-1.5 text-ink">{a}</td>
              <td className="tabular py-1.5 text-right text-ink">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Tooltip body: value first (strong), label second. */
export function TooltipCard({ value, label, color }: { value: ReactNode; label: ReactNode; color: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg">
      <div className="flex items-center gap-2">
        <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: color }} />
        <span className="tabular text-sm font-semibold text-ink">{value}</span>
      </div>
      <p className="mt-0.5 text-muted">{label}</p>
    </div>
  );
}
