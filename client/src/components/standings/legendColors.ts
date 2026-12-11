import type { StandingsLegend } from '@fd/shared';

/** Categorical slots in validated fixed order (see index.css); relegation is always the red slot. */
const SLOTS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)', 'var(--series-6)'];
const RELEGATION = /desc|releg/i;

/** Colour per legend mark. Colour follows the mark (entity), never the row position. */
export function legendColors(legend: StandingsLegend[]): Map<number, string> {
  const colors = new Map<number, string>();
  let slot = 0;
  for (const item of [...legend].sort((a, b) => a.mark - b.mark)) {
    if (RELEGATION.test(item.className ?? '') || RELEGATION.test(item.title)) {
      colors.set(item.mark, 'var(--series-critical)');
    } else {
      colors.set(item.mark, SLOTS[slot] ?? 'var(--axis)');
      slot++;
    }
  }
  return colors;
}
