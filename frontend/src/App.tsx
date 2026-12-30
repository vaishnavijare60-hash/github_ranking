import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { fetchLeaderboard, syncLeaderboard } from './api';
import type { DeveloperRecord, LeaderboardPayload, NavTab, TimeWindow } from './types';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { PodiumLeaderboard } from './components/PodiumLeaderboard';
import { LeaderboardTable } from './components/LeaderboardTable';
import { DashboardSkeleton } from './components/Skeletons';
import { NaviCursor } from './components/NaviCursor';
import { VisitorPrompt } from './components/VisitorPrompt';
import { SnowOverlay } from './components/SnowOverlay';
import { loadVisitorIdentity, saveVisitorIdentity, type VisitorIdentity } from './visitor';
import { exportCohortPdfReport } from './pdfReport';
import { formatTimestamp } from './utils';

// Lazy-load below-the-fold charts & secondary views for fast initial load
const ActivityChart = lazy(() =>
  import('./components/ActivityChart').then((m) => ({ default: m.ActivityChart })),
);
const DeveloperOverview = lazy(() =>
  import('./components/DeveloperOverview').then((m) => ({ default: m.DeveloperOverview })),
);
const AnalyticsCharts = lazy(() =>
  import('./components/AnalyticsCharts').then((m) => ({ default: m.AnalyticsCharts })),
);
const DevelopersGrid = lazy(() =>
  import('./components/DevelopersGrid').then((m) => ({ default: m.DevelopersGrid })),
);
const DeveloperProfile = lazy(() =>
  import('./components/DeveloperProfile').then((m) => ({ default: m.DeveloperProfile })),
);
const RepositoryExplorer = lazy(() =>
  import('./components/RepositoryExplorer').then((m) => ({ default: m.RepositoryExplorer })),
);
const DeveloperCompare = lazy(() =>
  import('./components/DeveloperCompare').then((m) => ({ default: m.DeveloperCompare })),
);
const MethodologyView = lazy(() =>
  import('./components/MethodologyView').then((m) => ({ default: m.MethodologyView })),
);

function ViewFallback() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-7 w-48 rounded bg-merit-elevated" />
      <div className="h-64 rounded-xl border border-merit-border bg-merit-surface" />
    </div>
  );
}

function ChartFallback({ height = 'h-[260px]' }: { height?: string }) {
  return <div className={`${height} animate-pulse rounded-xl border border-merit-border bg-merit-surface`} />;
}

function parseHash(): { tab: NavTab; profileUsername: string | null } {
  const hash = (window.location.hash || '').replace(/^#\/?/, '');
  if (hash.startsWith('developers/')) {
    const username = decodeURIComponent(hash.slice('developers/'.length));
    if (username) return { tab: 'developers', profileUsername: username };
  }
  if (
    hash === 'leaderboard' ||
    hash === 'developers' ||
    hash === 'repositories' ||
    hash === 'compare' ||
    hash === 'methodology' ||
    hash === 'overview'
  ) {
    return { tab: hash, profileUsername: null };
  }
  return { tab: 'overview', profileUsername: null };
}

export function App() {
  const initialRoute = parseHash();
  const [activeTab, setActiveTab] = useState<NavTab>(initialRoute.tab);
  const [profileUsername, setProfileUsername] = useState<string | null>(initialRoute.profileUsername);
  const [windowDays, setWindowDays] = useState<TimeWindow>(90);

  const [visitor, setVisitor] = useState<VisitorIdentity>(() => loadVisitorIdentity());
  const [showVisitorPrompt, setShowVisitorPrompt] = useState<boolean>(() => !loadVisitorIdentity().hasChosen);

  const handleSaveVisitor = useCallback((next: VisitorIdentity) => {
    saveVisitorIdentity(next);
    setVisitor(next);
    setShowVisitorPrompt(false);
  }, []);

  const handleDismissVisitorPrompt = useCallback(() => {
    setVisitor((prev) => {
      const updated: VisitorIdentity = { ...prev, hasChosen: true };
      saveVisitorIdentity(updated);
      return updated;
    });
    setShowVisitorPrompt(false);
  }, []);

  // Default to bold dark navy theme matching the reference streetwear aesthetic
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('meritx-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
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

  const handleExportCohortPdf = useCallback(async () => {
    if (!payload) return;
    await exportCohortPdfReport(payload);
    setSyncNotice('Downloaded MERITX cohort PDF report.');
  }, [payload]);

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

  const scrollToLeaderboard = useCallback(() => {
    const el = document.getElementById('meritx-leaderboard');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate('leaderboard', null);
    }
  }, [navigate]);

  const activeDeveloper = profileUsername
    ? payload?.developers.find((d) => d.username.toLowerCase() === profileUsername.toLowerCase()) || null
    : null;

  return (
    <div className="min-h-screen overflow-x-clip bg-merit-bg text-merit-text transition-colors duration-150">
      <SnowOverlay />
      <NaviCursor
        label={visitor.name}
        color={visitor.color}
        textColor={visitor.textColor}
      />
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        lastSynced={payload?.lastSynced || null}
        isSyncing={isSyncing}
        onSync={handleSync}
        developers={payload?.developers}
        onSelectDeveloper={handleOpenByUsername}
        visitor={visitor}
        onEditVisitor={() => setShowVisitorPrompt(true)}
      />

      <main className="mx-auto max-w-[1260px] px-4 py-6 sm:px-6 sm:py-7">
        {syncNotice && (
          <div className="animate-fade-in mb-5 flex items-center justify-between gap-3 rounded-lg border border-merit-accent/35 bg-merit-surface px-4 py-2.5 text-[12.5px] text-merit-muted shadow-soft">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="text-[11.5px] font-semibold text-merit-accent hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && !payload && <DashboardSkeleton />}

        {!loading && error && !payload && (
          <div className="mx-auto max-w-lg rounded-xl border border-merit-border bg-merit-surface p-8 text-center shadow-soft">
            <AlertTriangle className="mx-auto h-6 w-6 text-merit-yellow" />
            <h1 className="mt-3 font-display text-[24px] font-bold uppercase tracking-wide text-merit-text">
              Could not load rankings
            </h1>
            <p className="mt-1.5 text-[13px] text-merit-subtle">{error}</p>
            <button
              type="button"
              onClick={() => loadData(windowDays, true)}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-md bg-merit-accent px-5 text-[13px] font-bold uppercase tracking-wide text-white shadow-pink hover:bg-merit-accent-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </button>
          </div>
        )}

        {payload && (
          <div className="animate-fade-in space-y-6">
            {error && (
              <div className="flex items-center gap-2.5 rounded-lg border border-merit-yellow/40 bg-merit-surface px-4 py-2.5 text-[12.5px] text-merit-muted">
                <AlertTriangle className="h-4 w-4 shrink-0 text-merit-yellow" />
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
                {/* Full-impact editorial hero matching reference */}
                <HeroSection
                  summary={payload.summary}
                  developers={payload.developers}
                  onExploreLeaderboard={scrollToLeaderboard}
                  onViewInsights={() => handleTabChange('methodology')}
                  onSelectDeveloper={handleOpenByUsername}
                />

                {/* 4-stat ribbon + Podium Leaderboard + Top Contributors & Recent Activity */}
                <PodiumLeaderboard
                  summary={payload.summary}
                  developers={payload.developers}
                  windowDays={windowDays}
                  onWindowChange={setWindowDays}
                  isFilteringWindow={isFilteringWindow}
                  onSelectDeveloper={handleOpenByUsername}
                  onViewAllLeaderboard={() => handleTabChange('leaderboard')}
                />

                {/* Preserved Analytics & Charts below the fold */}
                <Suspense fallback={<ChartFallback height="h-[310px]" />}>
                  <ActivityChart summary={payload.summary} isDark={theme === 'dark'} />
                </Suspense>

                <Suspense fallback={<ChartFallback height="h-[310px]" />}>
                  <DeveloperOverview
                    developers={payload.developers}
                    history={payload.history}
                    languages={payload.summary.languages}
                    isDark={theme === 'dark'}
                    onSelectDeveloper={handleOpenDeveloper}
                  />
                </Suspense>

                <Suspense fallback={<ChartFallback height="h-[290px]" />}>
                  <AnalyticsCharts
                    summary={payload.summary}
                    developers={payload.developers}
                    isDark={theme === 'dark'}
                    onSelectDeveloper={handleOpenByUsername}
                  />
                </Suspense>
              </>
            ) : activeTab === 'leaderboard' ? (
              <div className="space-y-5">
                <div>
                  <h1 className="font-display text-[38px] font-black uppercase leading-none tracking-[0.01em] text-merit-text">
                    Full <span className="text-merit-accent">Leaderboard</span>
                  </h1>
                  <p className="mt-1.5 text-[13.5px] text-merit-subtle">
                    Compare Overall MERITX Score and Total Commits across 7d, 30d, 90d, and 12m windows, or export PDF/CSV reports.
                  </p>
                </div>
                <LeaderboardTable
                  developers={payload.developers}
                  onSelectDeveloper={handleOpenDeveloper}
                  windowDays={windowDays}
                  onWindowChange={setWindowDays}
                  isFilteringWindow={isFilteringWindow}
                  onExportPdf={handleExportCohortPdf}
                />
              </div>
            ) : activeTab === 'developers' ? (
              <Suspense fallback={<ViewFallback />}>
                <DevelopersGrid
                  developers={payload.developers}
                  onSelectDeveloper={handleOpenDeveloper}
                />
              </Suspense>
            ) : activeTab === 'repositories' ? (
              <Suspense fallback={<ViewFallback />}>
                <RepositoryExplorer onSelectDeveloper={handleOpenByUsername} />
              </Suspense>
            ) : activeTab === 'compare' ? (
              <Suspense fallback={<ViewFallback />}>
                <DeveloperCompare
                  developers={payload.developers}
                  isDark={theme === 'dark'}
                  onSelectDeveloper={handleOpenByUsername}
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

      <footer className="mt-12 border-t border-merit-border bg-merit-surface/50">
        <div className="mx-auto flex max-w-[1260px] flex-col items-start justify-between gap-2 px-4 py-5 text-[12px] text-merit-subtle sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong className="font-display text-[15px] font-black uppercase tracking-wide text-merit-text">
              MERIT<span className="text-merit-accent">X</span>
            </strong>{' '}
            · Real GitHub analytics for 6 registered developers.
            <span className="ml-2 text-[11px] text-merit-subtle">Made by Vaishnavi</span>
          </p>
          <p className="tabular-nums">
            {payload
              ? `Updated ${formatTimestamp(payload.lastSynced)} · ${windowDays === 365 ? '12-month' : `${windowDays}-day`} window`
              : 'Connecting to API…'}
          </p>
        </div>
      </footer>

      {showVisitorPrompt && (
        <VisitorPrompt
          visitor={visitor}
          onSave={handleSaveVisitor}
          onClose={handleDismissVisitorPrompt}
        />
      )}
    </div>
  );
}

export default App;
