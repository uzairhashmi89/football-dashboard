import type { PlayerProfile, PlayerSeasonStats } from '@fd/shared';
import { Flag, Shirt } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { QueryState } from '../components/QueryState';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Crest } from '../components/ui/Crest';
import { DataTable, type Column } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton, SkeletonRows } from '../components/ui/Skeleton';
import { StatTile } from '../components/ui/StatTile';
import { countryName, euroMillions, number, plainDate, seasonLabel } from '../lib/format';
import { useDocumentTitle } from '../lib/hooks';
import { ROLE_LABEL } from '../lib/match';
import { usePlayer } from '../lib/queries';

const FOOT = { right: 'Right', left: 'Left', both: 'Both' } as const;

export default function PlayerDetailPage() {
  const { id } = useParams();
  const q = usePlayer(id);
  useDocumentTitle(q.data?.name ?? 'Player');
  return (
    <QueryState
      query={q}
      loading={
        <div className="space-y-4">
          <Skeleton className="h-24 w-full max-w-md rounded-2xl" />
          <SkeletonRows rows={8} />
        </div>
      }
    >
      {(p) => <PlayerView player={p} />}
    </QueryState>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="rounded-xl bg-surface-2/70 px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-ink">{value}</dd>
    </div>
  );
}

function PlayerView({ player: p }: { player: PlayerProfile }) {
  const latestYear = p.seasonStats[0]?.year ?? null;
  const current = p.seasonStats.filter((s) => s.year === latestYear);
  const sum = (key: keyof Pick<PlayerSeasonStats, 'appearances' | 'goals' | 'assists' | 'minutes'>) => current.reduce((t, s) => t + s[key], 0);
  const fullName = [p.firstName, p.lastName].filter(Boolean).join(' ');

  const columns: Column<PlayerSeasonStats>[] = [
    { key: 'season', header: 'Season', cell: (s) => seasonLabel(s.year), sortValue: (s) => s.year },
    {
      key: 'comp',
      header: 'Competition',
      cell: (s) => (
        <span className="flex min-w-0 items-center gap-2">
          <Crest src={s.competition.logo} name={s.competition.name} size="xs" />
          {s.competition.id ? (
            <Link to={`/leagues/${s.competition.id}`} className="truncate text-ink hover:underline">
              {s.competition.name}
            </Link>
          ) : (
            <span className="truncate">{s.competition.name}</span>
          )}
        </span>
      ),
    },
    {
      key: 'team',
      header: 'Team',
      hideBelow: 'md',
      cell: (s) => (s.team.id ? <Link to={`/teams/${s.team.id}`} className="text-ink hover:underline">{s.team.name}</Link> : s.team.name),
    },
    { key: 'apps', header: 'Apps', title: 'Appearances', align: 'right', sortValue: (s) => s.appearances, cell: (s) => s.appearances },
    { key: 'starts', header: 'Starts', align: 'right', hideBelow: 'sm', sortValue: (s) => s.starts, cell: (s) => s.starts },
    { key: 'min', header: 'Min', title: 'Minutes', align: 'right', hideBelow: 'sm', sortValue: (s) => s.minutes, cell: (s) => number(s.minutes) },
    { key: 'g', header: 'G', title: 'Goals', align: 'right', sortValue: (s) => s.goals, cell: (s) => <span className="font-semibold text-ink">{s.goals}</span> },
    { key: 'a', header: 'A', title: 'Assists', align: 'right', sortValue: (s) => s.assists, cell: (s) => s.assists },
    { key: 'yc', header: 'YC', title: 'Yellow cards', align: 'right', hideBelow: 'sm', sortValue: (s) => s.yellowCards, cell: (s) => s.yellowCards },
    { key: 'rc', header: 'RC', title: 'Red cards', align: 'right', hideBelow: 'sm', sortValue: (s) => s.redCards, cell: (s) => s.redCards },
  ];

  return (
    <>
      <PageHeader
        media={<Crest src={p.avatar} name={p.name} size="xl" rounded />}
        title={p.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {fullName && fullName !== p.name && <span>{fullName}</span>}
            {p.role && <Badge>{ROLE_LABEL[p.role]}</Badge>}
            {p.team && (
              <span className="inline-flex items-center gap-1.5">
                <Crest src={p.team.shield} name={p.team.name} size="xs" />
                {p.team.id ? (
                  <Link to={`/teams/${p.team.id}`} className="hover:text-ink hover:underline">
                    {p.team.name}
                  </Link>
                ) : (
                  p.team.name
                )}
              </span>
            )}
            {p.squadNumber && (
              <span className="inline-flex items-center gap-1">
                <Shirt className="size-3.5" aria-hidden /> {p.squadNumber}
              </span>
            )}
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {current.length > 0 && (
            <section aria-label={`Season ${seasonLabel(latestYear)} totals`}>
              <h2 className="mb-3 text-lg font-semibold text-ink">Season {seasonLabel(latestYear)}</h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <StatTile label="Appearances" value={sum('appearances')} hint="All competitions" />
                <StatTile label="Goals" value={sum('goals')} />
                <StatTile label="Assists" value={sum('assists')} />
                <StatTile label="Minutes" value={number(sum('minutes'))} />
              </div>
            </section>
          )}

          <Card flush title="Statistics by competition" subtitle="As reported by the API for the selected season">
            {p.seasonStats.length === 0 ? (
              <EmptyState compact title="No statistics available" />
            ) : (
              <DataTable columns={columns} rows={p.seasonStats} rowKey={(s) => `${s.year}-${s.competition.id}-${s.team.id}`} caption={`${p.name} statistics by competition`} />
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card title="Profile">
            <dl className="grid grid-cols-2 gap-2">
              <Fact label="Age" value={p.age !== null ? `${p.age}` : null} />
              <Fact label="Born" value={p.birthdate ? plainDate(p.birthdate) : null} />
              <Fact
                label="Nationality"
                value={
                  p.countryCode ? (
                    <span className="inline-flex items-center gap-1.5">
                      {p.flag && <img src={p.flag} alt="" className="h-3 w-4 rounded-[2px] object-cover" referrerPolicy="no-referrer" />}
                      {countryName(p.countryCode)}
                    </span>
                  ) : null
                }
              />
              <Fact label="Birthplace" value={p.birthplace} />
              <Fact label="Height" value={p.height ? `${p.height} cm` : null} />
              <Fact label="Weight" value={p.weight ? `${p.weight} kg` : null} />
              <Fact label="Preferred foot" value={p.foot ? FOOT[p.foot] : null} />
              <Fact label="Market value" value={p.marketValueM !== null ? euroMillions(p.marketValueM) : null} />
              <Fact label="Contract until" value={p.contract?.end ? plainDate(p.contract.end) : null} />
            </dl>
            {p.positions.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs text-muted">Positions played</p>
                <ul className="flex flex-wrap gap-1.5">
                  {p.positions.map((pos) => (
                    <li key={pos.code}>
                      <Badge variant={pos === p.positions[0] ? 'accent' : 'outline'}>
                        {pos.code}
                        {pos.pct !== null && <span className="tabular font-normal">{pos.pct}%</span>}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {p.national && (
            <Card
              title={
                <span className="flex items-center gap-2">
                  <Flag className="size-4 text-muted" aria-hidden /> National team
                </span>
              }
              subtitle={countryName(p.national.countryCode) ?? undefined}
            >
              <dl className="grid grid-cols-2 gap-2">
                <Fact label="Caps" value={p.national.caps} />
                <Fact label="Goals" value={p.national.goals} />
                <Fact label="Debut" value={p.national.debut ? plainDate(p.national.debut) : null} />
              </dl>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
