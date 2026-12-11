import type { TeamRecord } from '@fd/shared';

/**
 * Thin segmented bar of wins / draws / losses (no text on the bar: the figures sit beside it).
 * Segments are separated by a 2px surface gap.
 */
export function RecordBar({ record, label }: { record: TeamRecord; label: string }) {
  const total = record.won + record.drawn + record.lost;
  const parts = [
    { key: 'W', value: record.won, cls: 'bg-win', name: 'won' },
    { key: 'D', value: record.drawn, cls: 'bg-draw', name: 'drawn' },
    { key: 'L', value: record.lost, cls: 'bg-loss', name: 'lost' },
  ].filter((p) => p.value > 0);
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted">{label}</span>
        <span className="tabular text-ink">
          <span className="font-semibold">{record.won}</span>W · <span className="font-semibold">{record.drawn}</span>D ·{' '}
          <span className="font-semibold">{record.lost}</span>L
        </span>
      </div>
      <div
        role="img"
        aria-label={`${label}: ${record.won} won, ${record.drawn} drawn, ${record.lost} lost of ${total}`}
        className="flex h-2 gap-[2px] overflow-hidden rounded-full bg-surface-2"
      >
        {total > 0 && parts.map((p) => <span key={p.key} className={`${p.cls} h-full first:rounded-l-full last:rounded-r-full`} style={{ width: `${(p.value / total) * 100}%` }} />)}
      </div>
    </div>
  );
}
