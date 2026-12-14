import type { Match, TeamRef } from '@fd/shared';
import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { dayLabel, dateKey, time } from '../../lib/format';
import { isLive, matchPath } from '../../lib/match';
import { Crest } from '../ui/Crest';
import { StatusBadge } from './StatusBadge';

interface MatchRowProps {
  match: Match;
  /** Show the date above the time (lists that span several days). */
  showDate?: boolean;
  /** Show the stadium under the teams. */
  showStadium?: boolean;
  /** Show the competition name under the teams (mixed-competition lists). */
  showCompetition?: boolean;
}

function TeamLine({ team, goals, pens, won, dim }: { team: TeamRef; goals: number | null; pens?: number; won: boolean; dim: boolean }) {
  const name = (
    <span className={clsx('truncate', won ? 'font-semibold text-ink' : dim ? 'text-muted' : 'text-ink')}>{team.name}</span>
  );
  return (
    <div className="flex items-center gap-2">
      <Crest src={team.shield} name={team.name} size="xs" />
      {team.id ? (
        <Link to={`/teams/${team.id}`} className="relative z-10 min-w-0 truncate hover:underline">
          {name}
        </Link>
      ) : (
        name
      )}
      <span className="ml-auto flex shrink-0 items-baseline gap-1 pl-2">
        {pens !== undefined && <span className="tabular text-xs text-muted">({pens})</span>}
        <span className={clsx('tabular w-5 text-right', won ? 'font-semibold text-ink' : 'text-ink')}>{goals ?? ''}</span>
      </span>
    </div>
  );
}

/**
 * One match: status column + both teams stacked with their scores. The whole row
 * opens the match page (a "stretched" link under the content); team names stay
 * separate links above it.
 */
export function MatchRow({ match, showDate, showStadium, showCompetition }: MatchRowProps) {
  const live = isLive(match);
  const finished = match.status === 'finished';
  const kickoffDay = match.kickoff ? dateKey(new Date(match.kickoff)) : null;
  return (
    <div className={clsx('relative flex items-center gap-3 px-4 py-2.5 transition-colors sm:px-5', live ? 'bg-live-soft/40 hover:bg-live-soft/60' : 'hover:bg-surface-2/50')}>
      <Link
        to={matchPath(match)}
        className="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        aria-label={`Match details: ${match.home.name} vs ${match.away.name}`}
      />
      <div className="flex w-14 shrink-0 flex-col items-start gap-0.5">
        {showDate && kickoffDay && <span className="text-[11px] text-muted">{dayLabel(kickoffDay)}</span>}
        {showDate && match.status === 'finished' && match.kickoff ? (
          <span className="tabular text-xs text-muted" title="Full time">{time(match.kickoff)} · FT</span>
        ) : (
          <StatusBadge match={match} />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <TeamLine team={match.home} goals={match.score.home} pens={match.penalties?.home} won={match.winner === 'home'} dim={finished && match.winner === 'away'} />
        <TeamLine team={match.away} goals={match.score.away} pens={match.penalties?.away} won={match.winner === 'away'} dim={finished && match.winner === 'home'} />
        {(showCompetition || (showStadium && match.stadium)) && (
          <p className="truncate pt-0.5 text-xs text-muted">
            {[showCompetition ? match.competition.name : null, showStadium ? match.stadium : null].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
    </div>
  );
}
