import type { SquadPlayer } from '@fd/shared';
import { Link } from 'react-router-dom';
import { ROLE_LABEL } from '../../lib/match';
import { Crest } from '../ui/Crest';
import { DataTable, type Column } from '../ui/DataTable';

const ROLE_ORDER = { GK: 0, DEF: 1, MID: 2, FWD: 3 } as const;

export function SquadTable({ players, caption }: { players: SquadPlayer[]; caption: string }) {
  const columns: Column<SquadPlayer>[] = [
    { key: 'num', header: '#', title: 'Shirt number', className: 'w-10 text-muted', cell: (p) => p.number ?? '–', sortValue: (p) => (p.number ? Number(p.number) : null) },
    {
      key: 'name',
      header: 'Player',
      sortValue: (p) => p.name,
      cell: (p) => (
        <Link to={`/players/${p.id}`} className="flex min-w-0 items-center gap-2 hover:underline">
          <Crest src={p.image} name={p.name} size="md" rounded />
          <span className="min-w-0">
            <span className="block truncate font-medium text-ink">{p.name}</span>
            <span className="block text-xs text-muted sm:hidden">{p.role ? ROLE_LABEL[p.role] : ''}</span>
          </span>
        </Link>
      ),
    },
    { key: 'role', header: 'Pos', title: 'Position', hideBelow: 'sm', sortValue: (p) => (p.role ? ROLE_ORDER[p.role] : 9), cell: (p) => <span className="text-muted">{p.role ?? '–'}</span> },
    { key: 'age', header: 'Age', align: 'right', hideBelow: 'md', sortValue: (p) => p.age, cell: (p) => p.age ?? '–' },
    { key: 'apps', header: 'Apps', title: 'Appearances', align: 'right', sortValue: (p) => p.appearances, cell: (p) => p.appearances },
    { key: 'mins', header: 'Min', title: 'Minutes played', align: 'right', hideBelow: 'md', sortValue: (p) => p.minutes, cell: (p) => p.minutes.toLocaleString() },
    { key: 'goals', header: 'G', title: 'Goals', align: 'right', sortValue: (p) => p.goals, cell: (p) => <span className="font-semibold text-ink">{p.goals}</span> },
    { key: 'assists', header: 'A', title: 'Assists', align: 'right', sortValue: (p) => p.assists, cell: (p) => p.assists },
    { key: 'yc', header: 'YC', title: 'Yellow cards', align: 'right', hideBelow: 'sm', sortValue: (p) => p.yellowCards, cell: (p) => p.yellowCards },
    { key: 'rc', header: 'RC', title: 'Red cards', align: 'right', hideBelow: 'sm', sortValue: (p) => p.redCards, cell: (p) => p.redCards },
  ];
  return <DataTable columns={columns} rows={players} rowKey={(p) => p.id} caption={caption} />;
}
