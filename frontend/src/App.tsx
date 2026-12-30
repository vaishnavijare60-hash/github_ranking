import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { fetchLeaderboard, syncLeaderboard } from './api';
import type { DeveloperRecord, LeaderboardPayload, NavTab, TimeWindow } from './types';
import { Header } from './components/Header';
import { KpiCards } from './components/KpiCards';
import { LeaderboardTable } from './components/LeaderboardTable';
import { ActivityChart } from './components/ActivityChart';
import { DeveloperOverview } from './components/DeveloperOverview';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { DashboardSkeleton } from './components/Skeletons';
import { formatTimestamp } from './utils';

// Lazy-load secondary views so the initial overview bundle stays fast
const DevelopersGrid = lazy(() =>
  import('./components/DevelopersGrid').then((m) => ({ default: m.DevelopersGrid })),
);
const DeveloperProfile = lazy(() =>
  import('./components/DeveloperProfile').then((m) => ({ default: m.DeveloperProfile })),
);
const MethodologyView = lazy(() =>
  import('./components/MethodologyView').then((m) => ({ default: m.MethodologyView })),
);

function ViewFallback() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-7 w-48 rounded bg-merit-elevated" />
      <div className="h-64 rounded-lg border border-merit-border bg-merit-surface" />
    </div>
  );
}

function parseHash(): { tab: NavTab; profileUsername: string | null } {
  const hash = (window.location.hash || '').replace(/^#\/?/, '');
  if (hash.startsWith('developers/')) {
    const username = decodeURIComponent(hash.slice('developers/'.length));
    if (username) return { tab: 'developers', profileUsername: username };
  }
  if (hash === 'leaderboard' || hash === 'developers' || hash === 'methodology' || hash === 'overview') {
    return { tab: hash, profileUsername: null };
  }
  return { tab: 'overview', profileUsername: null };
}

export function App() {
  const initialRoute = parseHash();
  const [activeTab, setActiveTab] = useState<NavTab>(initialRoute.tab);
  const [profileUsername, setProfileUsername] = useState<string | null>(initialRoute.profileUsername);
  const [windowDays, setWindowDays] = useState<TimeWindow>(90);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('meritx-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [payload, setPayload] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFilteringWindow, setIsFilteringWindow] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('meritx-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash();
      setActiveTab(next.tab);
      setProfileUsername(next.profileUsername);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((tab: NavTab, username: string | null = null) => {
    setActiveTab(tab);
    setProfileUsername(username);
    const nextHash = username ? `#developers/${encodeURIComponent(username)}` : `#${tab}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadData = useCallback(async (targetWindow: TimeWindow, isInitial = false) => {
    if (isInitial) {
      setLoading(true);
    } else {
      setIsFilteringWindow(true);
    }
    setError(null);
    try {
      const data = await fetchLeaderboard(targetWindow);
      setPayload(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach MERITX API.');
    } finally {
      setLoading(false);
      setIsFilteringWindow(false);
    }
  }, []);

  useEffect(() => {
    loadData(windowDays, payload === null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowDays]);

  const handleSync = useCallback(async () => {
    setIsSyncing(true);
    setError(null);
    setSyncNotice(null);
    try {
      const synced = await syncLeaderboard(true);
      if (windowDays === synced.windowDays) {
        setPayload(synced);
      } else {
        const windowed = await fetchLeaderboard(windowDays, true);
        setPayload(windowed);
      }
      if (synced.syncMeta?.skipped && synced.syncMeta.reason) {
        setSyncNotice(synced.syncMeta.reason);
      } else if (synced.partialFailure) {
        setSyncNotice(
          `Synced ${synced.freshCount}/${synced.totalRegistered} developers. Some profiles used cached metadata due to GitHub API limits.`,
        );
      } else {
        setSyncNotice(`Synced ${synced.freshCount} developers from ${synced.dataModeLabel}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Live GitHub sync failed.');
    } finally {
      setIsSyncing(false);
    }
  }, [windowDays]);

  const handleOpenDeveloper = useCallback(
    (dev: DeveloperRecord) => {
      navigate('developers', dev.username);
    },
    [navigate],
  );

  const handleOpenByUsername = useCallback(
    (username: string) => {
      navigate('developers', username);
    },
    [navigate],
  );

  const handleTabChange = useCallback(
    (tab: NavTab) => {
      navigate(tab, null);
    },
    [navigate],
  );

  const activeDeveloper = profileUsername
    ? payload?.developers.find((d) => d.username.toLowerCase() === profileUsername.toLowerCase()) || null
    : null;

  return (
    <div className="min-h-screen overflow-x-clip bg-merit-bg text-merit-text transition-colors duration-150">
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        lastSynced={payload?.lastSynced || null}
        isSyncing={isSyncing}
        onSync={handleSync}
      />

      <main className="mx-auto max-w-[1220px] px-4 py-6 sm:px-6 sm:py-7">
        {/* Inline sync notice */}
        {syncNotice && (
          <div className="animate-fade-in mb-5 flex items-center justify-between gap-3 rounded-lg border border-merit-border bg-merit-surface px-4 py-2.5 text-[12.5px] text-merit-muted shadow-soft">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="text-[11.5px] font-medium text-merit-subtle hover:text-merit-text"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Loading state */}
        {loading && !payload && <DashboardSkeleton />}

        {/* Error state when no cached data is loaded */}
        {!loading && error && !payload && (
          <div className="mx-auto max-w-lg rounded-lg border border-merit-border bg-merit-surface p-8 text-center shadow-soft">
            <AlertTriangle className="mx-auto h-6 w-6 text-merit-slate" />
            <h1 className="mt-3 text-[16px] font-semibold text-merit-text">
              Could not load developer rankings
            </h1>
            <p className="mt-1.5 text-[13px] text-merit-subtle">{error}</p>
            <button
              type="button"
              onClick={() => loadData(windowDays, true)}
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-md bg-merit-accent px-4 text-[13px] font-medium text-white transition-colors hover:bg-merit-accent-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </button>
          </div>
        )}

        {/* Main views */}
        {payload && (
          <div className="animate-fade-in space-y-6">
            {error && (
              <div className="flex items-center gap-2.5 rounded-lg border border-merit-border bg-merit-surface px-4 py-2.5 text-[12.5px] text-merit-muted">
                <AlertTriangle className="h-4 w-4 shrink-0 text-merit-bronze" />
                <span>{error}</span>
              </div>
            )}

            {profileUsername ? (
              <Suspense fallback={<ViewFallback />}>
                <DeveloperProfile
                  username={profileUsername}
                  initialDeveloper={activeDeveloper}
                  windowDays={windowDays}
                  isDark={theme === 'dark'}
                  onBack={() => navigate('overview', null)}
                  onWindowChange={setWindowDays}
                />
              </Suspense>
            ) : activeTab === 'overview' ? (
              <>
                {/* Welcome heading */}
                <section className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-merit-text">
                      Developer analytics
                    </h1>
                    <p className="mt-1 max-w-2xl text-[13.5px] text-merit-subtle">
                      Live GitHub ranking across six registered developers using the weighted MERITX
                      formula — transparent, reproducible, and backed by cached real activity.
                    </p>
                  </div>
                  <p className="shrink-0 text-[12px] text-merit-subtle tabular-nums">
                    {payload.dataModeLabel}
                  </p>
                </section>

                {/* 6 crisp KPI cards */}
                <KpiCards
                  summary={payload.summary}
                  onSelectTopDeveloper={handleOpenByUsername}
                />

                {/* Central Leaderboard preview */}
                <LeaderboardTable
                  developers={payload.developers}
                  onSelectDeveloper={handleOpenDeveloper}
                  windowDays={windowDays}
                  onWindowChange={setWindowDays}
                  isFilteringWindow={isFilteringWindow}
                  compact
                  onViewAll={() => handleTabChange('leaderboard')}
                />

                {/* Monthly / Weekly / Daily activity chart */}
                <ActivityChart summary={payload.summary} isDark={theme === 'dark'} />

                {/* Developer comparison & Score trajectory */}
                <DeveloperOverview
                  developers={payload.developers}
                  history={payload.history}
                  languages={payload.summary.languages}
                  isDark={theme === 'dark'}
                  onSelectDeveloper={handleOpenDeveloper}
                />

                {/* Consistency, Language distribution & Recent repo activity */}
                <AnalyticsCharts
                  summary={payload.summary}
                  developers={payload.developers}
                  isDark={theme === 'dark'}
                  onSelectDeveloper={handleOpenByUsername}
                />
              </>
            ) : activeTab === 'leaderboard' ? (
              <div className="space-y-5">
                <div>
                  <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-merit-text">
                    Leaderboard
                  </h1>
                  <p className="mt-1 text-[13.5px] text-merit-subtle">
                    Compare Overall MERITX Score and Total Commits across 7d, 30d, 90d, and 12m windows.
                  </p>
                </div>
                <LeaderboardTable
                  developers={payload.developers}
                  onSelectDeveloper={handleOpenDeveloper}
                  windowDays={windowDays}
                  onWindowChange={setWindowDays}
                  isFilteringWindow={isFilteringWindow}
                />
              </div>
            ) : activeTab === 'developers' ? (
              <Suspense fallback={<ViewFallback />}>
                <DevelopersGrid
                  developers={payload.developers}
                  onSelectDeveloper={handleOpenDeveloper}
                />
              </Suspense>
            ) : (
              <Suspense fallback={<ViewFallback />}>
                <MethodologyView payload={payload} />
              </Suspense>
            )}
          </div>
        )}
      </main>

      {/* Subtle footer */}
      <footer className="mt-10 border-t border-merit-border bg-merit-surface/50">
        <div className="mx-auto flex max-w-[1220px] flex-col items-start justify-between gap-2 px-4 py-4 text-[12px] text-merit-subtle sm:flex-row sm:items-center sm:px-6">
          <p>MERITX · Developer analytics for 6 registered GitHub profiles.</p>
          <p className="tabular-nums">
            {payload
              ? `Updated ${formatTimestamp(payload.lastSynced)} · ${windowDays === 365 ? '12-month' : `${windowDays}-day`} window`
              : 'Connecting to API…'}
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
