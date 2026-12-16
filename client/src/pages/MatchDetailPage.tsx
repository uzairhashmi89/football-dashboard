import type { LineupPlayer, MatchDetail, MatchEvent, MatchEventKind, TeamRef } from '@fd/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, Clock, Goal, History, MapPin, Shirt, Whistle } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { StatusBadge } from '../components/match/StatusBadge';
import { QueryState } from '../components/QueryState';
import { Card } from '../components/ui/Card';
import { Crest } from '../components/ui/Crest';
import { EmptyState } from '../components/ui/EmptyState';
import { RefreshIndicator } from '../components/ui/RefreshIndicator';
import { Skeleton, SkeletonRows } from '../components/ui/Skeleton';
import { dateTime, time } from '../lib/format';
import { useDocumentTitle } from '../lib/hooks';
import { EVENT_LABEL, isLive, matchRefetchMs, minuteLabel, STATUS_LABEL, timelineItems, type TimelineItem } from '../lib/match';
import { useMatch } from '../lib/queries';

export default function MatchDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const rawYear = params.get('year');
  const q = useMatch(id, rawYear && /^\d{4}$/.test(rawYear) ? rawYear : undefined);
  useDocumentTitle(q.data ? `${q.data.home.name} vs ${q.data.away.name}` : 'Match');
  return (
    <QueryState
      query={q}
      loading={
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <SkeletonRows rows={8} />
        </div>
      }
    >
      {(m) => <MatchView match={m} query={q} />}
    </QueryState>
  );
}

function MatchView({ match: m, query }: { match: MatchDetail; query: UseQueryResult<MatchDetail> }) {
  const polling = matchRefetchMs(m) !== false;
  return (
    <div className="space-y-6">
      <Scoreboard match={m} refresh={polling && <RefreshIndicator updatedAt={query.dataUpdatedAt} fetching={query.isFetching} onRefresh={() => void query.refetch()} />} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Timeline match={m} polling={polling} />
        {m.lineups && <Lineups match={m} lineups={m.lineups} />}
      </div>
    </div>
  );
}

// --- Scoreboard ------------------------------------------------------------------

function TeamSide({ team, coach, align }: { team: TeamRef; coach: string | null; align: 'left' | 'right' }) {
  const name = <span className="line-clamp-2 text-sm font-semibold text-ink sm:text-base">{team.name}</span>;
  return (
    <div className={clsx('flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:gap-3', align === 'right' ? 'sm:flex-row-reverse sm:text-right' : 'sm:text-left')}>
      <Crest src={team.shield} name={team.name} size="lg" />
      <div className="min-w-0">
        {team.id ? (
          <Link to={`/teams/${team.id}`} className="hover:underline">
            {name}
          </Link>
        ) : (
          name
        )}
        {coach && <p className="truncate text-xs text-muted">{coach}</p>}
      </div>
    </div>
  );
}

function Scoreboard({ match: m, refresh }: { match: MatchDetail; refresh: ReactNode }) {
  const live = isLive(m);
  const played = m.score.home !== null && m.score.away !== null;
  return (
    <Card className={clsx(live && 'border-live/40')}>
      <div className="mb-4 flex items-center gap-2 text-xs text-muted">
        <Crest src={m.competition.logo} name={m.competition.name} size="xs" />
        {m.competition.id ? (
          <Link to={`/leagues/${m.competition.id}`} className="truncate hover:text-ink hover:underline">
            {m.competition.name}
          </Link>
        ) : (
          <span className="truncate">{m.competition.name}</span>
        )}
        {m.round && <span className="shrink-0">· Round {m.round}</span>}
        <span className="ml-auto shrink-0">{refresh}</span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
        <TeamSide team={m.home} coach={m.coaches.home} align="left" />
        <div className="flex flex-col items-center gap-1">
          {played ? (
            <p className="tabular text-3xl font-bold tracking-tight text-ink sm:text-4xl" aria-label={`${m.score.home} to ${m.score.away}`}>
              {m.score.home}
              <span className="px-1.5 text-muted">–</span>
              {m.score.away}
            </p>
          ) : (
            <p className="tabular text-2xl font-semibold text-ink">{m.hasTime ? time(m.kickoff) : 'TBD'}</p>
          )}
          {m.penalties && (
            <p className="tabular text-xs text-muted">
              Pens {m.penalties.home}–{m.penalties.away}
            </p>
          )}
          {m.status === 'scheduled' ? (
            <span className="text-xs text-muted">{STATUS_LABEL.scheduled}</span>
          ) : (
            <StatusBadge match={m} className="text-sm" />
          )}
        </div>
        <TeamSide team={m.away} coach={m.coaches.away} align="right" />
      </div>

      <dl className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-muted">
        {m.kickoff && <Fact icon={Clock} label="Kick-off" value={m.hasTime ? dateTime(m.kickoff) : new Date(m.kickoff).toLocaleDateString()} />}
        {m.stadium && <Fact icon={MapPin} label="Stadium" value={m.stadium} />}
        {m.referee && <Fact icon={Whistle} label="Referee" value={m.referee} />}
      </dl>
    </Card>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="inline-flex items-center gap-1">
      <dt>
        <Icon className="size-3.5" aria-hidden />
        <span className="sr-only">{label}</span>
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

// --- Timeline --------------------------------------------------------------------

function CardMark({ kind }: { kind: 'yellow' | 'red' | 'second' }) {
  if (kind === 'second') {
    return (
      <span aria-hidden className="relative inline-block h-3.5 w-3.5 shrink-0">
        <span className="absolute top-0 left-0 h-3 w-2 rounded-[2px] bg-yellow-400" />
        <span className="absolute right-0 bottom-0 h-3 w-2 rounded-[2px] bg-red-600" />
      </span>
    );
  }
  return <span aria-hidden className={clsx('inline-block h-3 w-2 shrink-0 rounded-[2px]', kind === 'yellow' ? 'bg-yellow-400' : 'bg-red-600')} />;
}

function EventIcon({ kind }: { kind: MatchEventKind }) {
  switch (kind) {
    case 'yellow_card':
      return <CardMark kind="yellow" />;
    case 'second_yellow':
      return <CardMark kind="second" />;
    case 'red_card':
      return <CardMark kind="red" />;
    case 'penalty_missed':
      return <Goal className="size-4 shrink-0 text-muted" aria-hidden />;
    case 'own_goal':
      return <Goal className="size-4 shrink-0 text-loss" aria-hidden />;
    default:
      return <Goal className="size-4 shrink-0 text-ink" aria-hidden />;
  }
}

function PlayerName({ player, className }: { player: { id: string | null; name: string }; className?: string }) {
  return player.id ? (
    <Link to={`/players/${player.id}`} className={clsx('truncate hover:underline', className)}>
      {player.name}
    </Link>
  ) : (
    <span className={clsx('truncate', className)}>{player.name}</span>
  );
}

const GOAL_KINDS: MatchEventKind[] = ['goal', 'penalty_goal', 'own_goal'];

function EventContent({ item, align }: { item: TimelineItem; align: 'left' | 'right' }) {
  const row = clsx('flex min-w-0 items-center gap-1.5', align === 'left' && 'flex-row-reverse');
  if (item.type === 'subs') {
    return (
      <div className={clsx('min-w-0 space-y-0.5', align === 'left' && 'text-right')}>
        {item.on.map((p, i) => (
          <div key={`on${p.id ?? i}`} className={row}>
            <ArrowUp className="size-3.5 shrink-0 text-win" aria-label="On" />
            <PlayerName player={p} className="text-ink" />
          </div>
        ))}
        {item.off.map((p, i) => (
          <div key={`off${p.id ?? i}`} className={row}>
            <ArrowDown className="size-3.5 shrink-0 text-loss" aria-label="Off" />
            <PlayerName player={p} className="text-muted" />
          </div>
        ))}
      </div>
    );
  }
  const e: MatchEvent = item.event;
  const isGoal = GOAL_KINDS.includes(e.kind);
  const note = e.kind === 'goal' ? null : EVENT_LABEL[e.kind];
  return (
    <div className={clsx('min-w-0', align === 'left' && 'text-right')}>
      <div className={row}>
        <EventIcon kind={e.kind} />
        <PlayerName player={e.player} className={isGoal ? 'font-semibold text-ink' : 'text-ink'} />
      </div>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );
}

const PERIOD_BREAK: Record<number, string> = { 2: 'Half-time', 3: 'Extra time', 4: 'Extra time, second half' };

function Timeline({ match: m, polling }: { match: MatchDetail; polling: boolean }) {
  const items = timelineItems(m.events);
  // Only goals so far while live: lower leagues often publish cards and subs after full time.
  const onlyGoals = isLive(m) && m.events.every((e) => GOAL_KINDS.includes(e.kind));

  if (items.length === 0) {
    return (
      <Card title="Timeline" subtitle="Goals, cards and substitutions">
        {m.status === 'scheduled' || m.status === 'postponed' ? (
          <EmptyState compact icon={History} title="Not started yet" description="Goals, cards and substitutions will appear here once the match is under way." />
        ) : polling ? (
          <EmptyState
            compact
            icon={History}
            title="No events published yet"
            description="The data provider hasn't published goals, cards or substitutions for this match yet. In lower leagues they are often added only after the match, usually within two hours of full time. This page checks for them automatically."
          />
        ) : (
          <EmptyState compact icon={History} title="No events available" description="The data provider has no goals, cards or substitutions for this match." />
        )}
      </Card>
    );
  }

  let lastPeriod: number | null = null;
  return (
    <Card title="Timeline" subtitle="Goals, cards and substitutions" flush>
      <ol className="pb-2">
        {items.map((item) => {
          const period = item.period;
          const breakLabel = period !== null && lastPeriod !== null && period > lastPeriod ? PERIOD_BREAK[period] : undefined;
          if (period !== null) lastPeriod = period;
          return (
            <Fragment key={item.key}>
              {breakLabel && (
                <li className="flex items-center gap-3 px-4 py-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase sm:px-5" aria-hidden>
                  <span className="h-px flex-1 bg-line" />
                  {breakLabel}
                  <span className="h-px flex-1 bg-line" />
                </li>
              )}
              <li className="grid grid-cols-[1fr_3.25rem_1fr] items-center gap-2 px-4 py-2 text-sm sm:px-5">
                <div className="flex min-w-0 justify-end">{item.side === 'home' && <EventContent item={item} align="left" />}</div>
                <span className="tabular mx-auto rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink">
                  {minuteLabel(item.minute, item.period)}
                  <span className="sr-only">{item.side === 'home' ? `, ${m.home.name}` : `, ${m.away.name}`}</span>
                </span>
                <div className="flex min-w-0 justify-start">{item.side === 'away' && <EventContent item={item} align="right" />}</div>
              </li>
            </Fragment>
          );
        })}
      </ol>
      {onlyGoals && (
        <p className="border-t border-line px-4 py-2.5 text-xs text-muted sm:px-5">
          No cards or substitutions yet. In lower leagues the data provider often adds them only after full time.
        </p>
      )}
    </Card>
  );
}

// --- Line-ups --------------------------------------------------------------------

interface SideExtras {
  /** Minute each starter went off, by player id. */
  off: Map<string, string>;
  /** Substitutes who came on, with their minute. */
  on: { player: MatchEvent['player']; minute: string }[];
}

function sideExtras(events: MatchEvent[], side: MatchEvent['side']): SideExtras {
  const off = new Map<string, string>();
  const on: SideExtras['on'] = [];
  for (const e of events) {
    if (e.side !== side) continue;
    if (e.kind === 'sub_out' && e.player.id) off.set(e.player.id, minuteLabel(e.minute, e.period));
    if (e.kind === 'sub_in') on.push({ player: e.player, minute: minuteLabel(e.minute, e.period) });
  }
  return { off, on };
}

function Markers({ p }: { p: LineupPlayer }) {
  const goals = Array.from({ length: Math.min(p.goals, 5) });
  return (
    <span className="ml-auto flex shrink-0 items-center gap-1 pl-1">
      {goals.map((_, i) => (
        <Goal key={i} className="size-3.5 text-ink" aria-label="Goal" />
      ))}
      {p.yellows > 0 && (
        <span aria-label="Yellow card">
          <CardMark kind={p.yellows > 1 ? 'second' : 'yellow'} />
        </span>
      )}
      {p.reds > 0 && p.yellows < 2 && (
        <span aria-label="Red card">
          <CardMark kind="red" />
        </span>
      )}
    </span>
  );
}

function LineupColumn({ team, players, extras }: { team: TeamRef; players: LineupPlayer[]; extras: SideExtras }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center gap-2">
        <Crest src={team.shield} name={team.name} size="xs" />
        <h3 className="truncate text-sm font-semibold text-ink">{team.name}</h3>
      </div>
      {players.length === 0 ? (
        <p className="text-xs text-muted">Not published</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {players.map((p, i) => {
            const offAt = p.id ? extras.off.get(p.id) : undefined;
            return (
              <li key={p.id ?? i} className="flex min-w-0 items-center gap-2">
                <span className="tabular w-5 shrink-0 text-right text-xs text-muted">{p.number ?? ''}</span>
                <PlayerName player={p} className="min-w-0 text-ink" />
                {offAt && (
                  <span className="tabular inline-flex shrink-0 items-center text-[11px] text-muted" title={`Off ${offAt}`}>
                    <ArrowDown className="size-3 text-loss" aria-label="Off" />
                    {offAt}
                  </span>
                )}
                <Markers p={p} />
              </li>
            );
          })}
        </ul>
      )}
      {extras.on.length > 0 && (
        <>
          <p className="mt-3 mb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">Subs used</p>
          <ul className="space-y-1 text-sm">
            {extras.on.map(({ player, minute }, i) => (
              <li key={`${player.id ?? i}-${minute}`} className="flex min-w-0 items-center gap-2">
                <ArrowUp className="size-3.5 w-5 shrink-0 text-win" aria-label="On" />
                <PlayerName player={player} className="min-w-0 text-ink" />
                <span className="tabular shrink-0 text-[11px] text-muted">{minute}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Lineups({ match: m, lineups }: { match: MatchDetail; lineups: NonNullable<MatchDetail['lineups']> }) {
  return (
    <Card title={<span className="inline-flex items-center gap-2"><Shirt className="size-4 text-muted" aria-hidden />Line-ups</span>} subtitle="Starting XI">
      <div className="grid grid-cols-2 gap-4 sm:gap-6">
        <LineupColumn team={m.home} players={lineups.home} extras={sideExtras(m.events, 'home')} />
        <LineupColumn team={m.away} players={lineups.away} extras={sideExtras(m.events, 'away')} />
      </div>
    </Card>
  );
}
