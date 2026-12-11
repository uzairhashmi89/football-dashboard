import type { TeamSummary } from '@fd/shared';
import { Link } from 'react-router-dom';
import { Crest } from '../ui/Crest';

export function TeamGrid({ teams }: { teams: TeamSummary[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {teams.map((t) => (
        <li key={t.id}>
          <Link
            to={`/teams/${t.id}`}
            className="group flex h-full flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-center transition-colors hover:border-accent hover:bg-surface-2/50"
          >
            <Crest src={t.shield} name={t.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink group-hover:underline">{t.name}</p>
              {t.fullName && t.fullName !== t.name && <p className="line-clamp-1 text-xs text-muted">{t.fullName}</p>}
            </div>
            {t.color && <span aria-hidden className="mt-auto h-1 w-8 rounded-full" style={{ background: t.color }} />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
