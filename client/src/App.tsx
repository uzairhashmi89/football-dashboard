import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { SkeletonRows } from './components/ui/Skeleton';

const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const LivePage = lazy(() => import('./pages/LivePage'));
const FixturesPage = lazy(() => import('./pages/FixturesPage'));
const MatchDetailPage = lazy(() => import('./pages/MatchDetailPage'));
const LeaguesPage = lazy(() => import('./pages/LeaguesPage'));
const TeamsPage = lazy(() => import('./pages/TeamsPage'));
const TeamDetailPage = lazy(() => import('./pages/TeamDetailPage'));
const PlayersPage = lazy(() => import('./pages/PlayersPage'));
const PlayerDetailPage = lazy(() => import('./pages/PlayerDetailPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export function App() {
  const location = useLocation();
  return (
    <AppShell>
      {/* Reset the boundary when the route changes so one broken page doesn't stick. */}
      <ErrorBoundary key={location.pathname}>
        <Suspense fallback={<SkeletonRows rows={8} className="pt-4" />}>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/live" element={<LivePage />} />
            <Route path="/fixtures" element={<FixturesPage />} />
            <Route path="/matches/:id" element={<MatchDetailPage />} />
            <Route path="/leagues" element={<LeaguesPage />} />
            <Route path="/leagues/:id" element={<LeaguesPage />} />
            <Route path="/teams" element={<TeamsPage />} />
            <Route path="/teams/:id" element={<TeamDetailPage />} />
            <Route path="/players" element={<PlayersPage />} />
            <Route path="/players/:id" element={<PlayerDetailPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}
