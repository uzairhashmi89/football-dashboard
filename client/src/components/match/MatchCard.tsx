import type { Match } from '@fd/shared';
import { Crest } from '../ui/Crest';
import { MatchRow } from './MatchRow';

/** A match inside its own card, labelled with its competition (overview strips). */
export function MatchCard({ match }: { match: Match }) {
  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line px-4 py-2 text-xs text-muted sm:px-5">
        <Crest src={match.competition.logo} name={match.competition.name} size="xs" />
        <span className="truncate">{match.competition.name}</span>
        {match.round && <span className="ml-auto shrink-0">Round {match.round}</span>}
      </div>
      <MatchRow match={match} />
    </article>
  );
}
