import type { Match } from '@fd/shared';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { groupByCompetition } from '../../lib/match';
import { Crest } from '../ui/Crest';
import { MatchRow } from './MatchRow';

interface MatchListProps {
  matches: Match[];
  /** Group under competition headers (default true). */
  grouped?: boolean;
  showDate?: boolean;
  showStadium?: boolean;
  showCompetition?: boolean;
}

/** Matches grouped by competition, most important competitions first. */
export function MatchList({ matches, grouped = true, showDate, showStadium, showCompetition }: MatchListProps) {
  if (!grouped) {
    return (
      <ul className="divide-y divide-line">
        {matches.map((m) => (
          <li key={m.id}>
            <MatchRow match={m} showDate={showDate} showStadium={showStadium} showCompetition={showCompetition} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-3">
      {groupByCompetition(matches).map((g) => (
        <section key={g.key} className="overflow-hidden rounded-2xl border border-line bg-surface" aria-label={g.name}>
          <header className="flex items-center gap-2 border-b border-line bg-surface-2/60 px-4 py-2 sm:px-5">
            <Crest src={g.logo ?? g.flag} name={g.name} size="xs" />
            <h3 className="min-w-0 truncate text-sm font-semibold text-ink">{g.name}</h3>
            <span className="tabular text-xs text-muted">{g.matches.length}</span>
            {g.id && (
              <Link to={`/leagues/${g.id}`} className="ml-auto inline-flex shrink-0 items-center text-xs font-medium text-muted hover:text-ink">
                Table <ChevronRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </header>
          <ul className="divide-y divide-line">
            {g.matches.map((m) => (
              <li key={m.id}>
                <MatchRow match={m} showDate={showDate} showStadium={showStadium} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
