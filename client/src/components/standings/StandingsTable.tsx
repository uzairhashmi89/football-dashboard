import type { StandingRow, StandingsLegend } from '@fd/shared';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Crest } from '../ui/Crest';
import { DataTable, type Column } from '../ui/DataTable';
import { FormPills } from './FormPills';
import { legendColors } from './legendColors';

interface StandingsTableProps {
  rows: StandingRow[];
  legend: StandingsLegend[];
  caption: string;
  /** Fewer columns (overview snapshot). */
  compact?: boolean;
  highlightTeamId?: string | null;
}

export function StandingsTable({ rows, legend, caption, compact, highlightTeamId }: StandingsTableProps) {
  const colors = legendColors(legend);
  const titles = new Map(legend.map((l) => [l.mark, l.title]));

  const columns: Column<StandingRow>[] = [
    {
      key: 'pos',
      header: '#',
      title: 'Position',
      className: 'w-10',
      cell: (r) => {
        const color = r.mark !== null ? colors.get(r.mark) : undefined;
        return (
          <span className="relative inline-flex items-center gap-1 pl-2" title={r.mark !== null ? titles.get(r.mark) : undefined}>
            <span aria-hidden className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-full" style={{ background: color ?? 'transparent' }} />
            <span className="font-medium text-ink">{r.position}</span>
            {r.direction === 'up' && <ArrowUp className="size-3 text-win" aria-label="moved up" />}
            {r.direction === 'down' && <ArrowDown className="size-3 text-loss" aria-label="moved down" />}
          </span>
        );
      },
    },
    {
      key: 'team',
      header: 'Team',
      cell: (r) => (
        <span className="flex min-w-0 items-center gap-2">
          <Crest src={r.team.shield} name={r.team.name} size="xs" />
          {r.team.id ? (
            <Link to={`/teams/${r.team.id}`} className="truncate font-medium text-ink hover:underline">
              {r.team.name}
            </Link>
          ) : (
            <span className="truncate font-medium text-ink">{r.team.name}</span>
          )}
        </span>
      ),
      className: 'max-w-[12rem] sm:max-w-none',
    },
    { key: 'p', header: 'P', title: 'Played', align: 'right', cell: (r) => r.played },
    ...(compact
      ? []
      : ([
          { key: 'w', header: 'W', title: 'Won', align: 'right', hideBelow: 'sm', cell: (r) => r.wins },
          { key: 'd', header: 'D', title: 'Drawn', align: 'right', hideBelow: 'sm', cell: (r) => r.draws },
          { key: 'l', header: 'L', title: 'Lost', align: 'right', hideBelow: 'sm', cell: (r) => r.losses },
          { key: 'gf', header: 'GF', title: 'Goals for', align: 'right', hideBelow: 'md', cell: (r) => r.goalsFor },
          { key: 'ga', header: 'GA', title: 'Goals against', align: 'right', hideBelow: 'md', cell: (r) => r.goalsAgainst },
        ] satisfies Column<StandingRow>[])),
    {
      key: 'gd',
      header: 'GD',
      title: 'Goal difference',
      align: 'right',
      cell: (r) => (r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference),
    },
    { key: 'pts', header: 'Pts', title: 'Points', align: 'right', cell: (r) => <span className="font-semibold text-ink">{r.points}</span> },
    ...(compact
      ? []
      : ([{ key: 'form', header: 'Form', hideBelow: 'lg', cell: (r) => <FormPills form={r.form} /> }] satisfies Column<StandingRow>[])),
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(r) => `${r.team.id ?? r.team.name}-${r.position}`}
      caption={caption}
      dense={compact}
      rowClassName={(r) => (highlightTeamId && r.team.id === highlightTeamId ? 'bg-accent-soft' : undefined)}
    />
  );
}

/** Colour key for the table's position marks. Each swatch sits next to its text label. */
export function StandingsLegendKey({ legend }: { legend: StandingsLegend[] }) {
  if (legend.length === 0) return null;
  const colors = legendColors(legend);
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
      {legend.map((l) => (
        <li key={l.mark} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-[3px] rounded-full" style={{ background: colors.get(l.mark) }} />
          {l.title}
        </li>
      ))}
    </ul>
  );
}
