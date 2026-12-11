import clsx from 'clsx';
import { Globe2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { userTimeZone } from '../../lib/api';
import { useLiveCount } from '../../lib/queries';
import { LiveDot } from '../ui/Badge';
import { NAV } from './nav';
import { ThemeToggle } from './ThemeToggle';

function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight text-ink">
      <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-ink">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8.2l3 2.2-1.1 3.4h-3.8L9 10.4z" fill="currentColor" stroke="none" />
        </svg>
      </span>
      Matchday
    </span>
  );
}

function LiveCountBadge() {
  const { data } = useLiveCount();
  if (!data || data.total <= 0) return null;
  return (
    <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-live-soft px-1.5 py-0.5 text-[11px] font-semibold text-live" aria-label={`${data.total} matches live`}>
      <LiveDot className="size-1.5" />
      {data.total}
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:pl-60">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center px-5">
          <Logo />
        </div>
        <nav aria-label="Main" className="flex-1 space-y-0.5 px-3 py-2">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink',
                )
              }
            >
              <Icon className="size-[18px]" aria-hidden />
              {label}
              {to === '/live' && <LiveCountBadge />}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line px-5 py-4 text-xs text-muted">
          Data from the BeSoccer API.
          <br />
          Times shown in your time zone.
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur sm:px-6 lg:h-16 lg:px-8">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <span className="hidden items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-muted sm:inline-flex" title="All times are shown in this time zone">
            <Globe2 className="size-3.5" aria-hidden />
            {userTimeZone.replace(/_/g, ' ')}
          </span>
          <ThemeToggle />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-7xl px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
        {children}
      </main>

      {/* Mobile bottom navigation */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-6">
          {NAV.map(({ to, short, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  clsx('relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', isActive ? 'text-accent' : 'text-muted')
                }
              >
                <Icon className="size-5" aria-hidden />
                {short}
                {to === '/live' && (
                  <span className="absolute top-1.5 right-[calc(50%-18px)]">
                    <LiveCountBadgeDot />
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function LiveCountBadgeDot() {
  const { data } = useLiveCount();
  if (!data || data.total <= 0) return null;
  return <LiveDot className="size-2" />;
}
