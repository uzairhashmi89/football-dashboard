import { useMemo } from 'react';
import { useTheme } from '../../lib/theme';

export interface ChartColors {
  series1: string;
  grid: string;
  axis: string;
  ink: string;
  muted: string;
  surface: string;
}

/** Resolves the chart tokens from CSS custom properties for the active theme. */
export function useChartColors(): ChartColors {
  const { resolved } = useTheme();
  return useMemo(() => {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
    return {
      series1: read('--series-1', '#257de0'),
      grid: read('--grid', '#e7e7e7'),
      axis: read('--axis', '#c2c2c2'),
      ink: read('--ink', '#191919'),
      muted: read('--muted', '#666666'),
      surface: read('--surface', '#ffffff'),
    };
    // `resolved` is the dependency: tokens change when the theme flips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved]);
}
