import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { fetchLeaderboard, syncLeaderboard } from './api';
import type { DeveloperRecord, LeaderboardPayload, NavTab } from './types';
import { Header } from './components/Header';
import { KpiCards } from './components/KpiCards';
import { LeaderboardTable } from './components/LeaderboardTable';
import { ActivityChart } from './components/ActivityChart';
import { DeveloperOverview } from './components/DeveloperOverview';
import { DeveloperDrawer } from './components/DeveloperDrawer';
import { DevelopersGrid } from './components/DevelopersGrid';
import { MethodologyView } from './components/MethodologyView';
import { DashboardSkeleton } from './components/Skeletons';
import { formatTimestamp } from './utils';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('meritx-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [payload, setPayload] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [selectedDeveloper, setSelectedDeveloper] = useState<DeveloperRecord | null>(null);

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

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboard();
      setPayload(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach MERITX API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSync = async () => {
    setIsSyncing(true);
    setError(null);
    setSyncNotice(null);
    try {
      const data = await syncLeaderboard(true);
      setPayload(data);
      if (data.syncMeta?.skipped && data.syncMeta.reason) {
        setSyncNotice(data.syncMeta.reason);
      } else if (data.partialFailure) {
        setSyncNotice(
          `Synced ${data.freshCount}/${data.totalRegistered} developers. Some profiles used cached snapshots due to GitHub API limits.`,
        );
      } else {
        setSyncNotice(`Synced ${data.freshCount} developers from ${data.dataModeLabel}.`);
      }
      // Keep open drawer synchronized with fresh data
      if (selectedDeveloper) {
        const refreshed = data.developers.find(
          (d) => d.username.toLowerCase() === selectedDeveloper.username.toLowerCase(),
        );
        if (refreshed) setSelectedDeveloper(refreshed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Live GitHub sync failed.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSelectTop = (username: string) => {
    const found = payload?.developers.find((d) => d.username.toLowerCase() === username.toLowerCase());
    if (found) setSelectedDeveloper(found);
  };

  return (
    <div className="min-h-screen bg-merit-bg text-merit-text transition-colors duration-150">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        lastSynced={payload?.lastSynced || null}
        isSyncing={isSyncing}
        onSync={handleSync}
      />

      <main className="mx-auto max-w-[1220px] px-4 py-7 sm:px-6">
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
              onClick={loadData}
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-md bg-merit-accent px-4 text-[13px] font-medium text-white transition-colors hover:bg-merit-accent-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </button>
          </div>
        )}

        {/* Main content */}
        {payload && (
          <div className="animate-fade-in space-y-6">
            {error && (
              <div className="flex items-center gap-2.5 rounded-lg border border-merit-border bg-merit-surface px-4 py-2.5 text-[12.5px] text-merit-muted">
                <AlertTriangle className="h-4 w-4 shrink-0 text-merit-bronze" />
                <span>{error}</span>
              </div>
            )}

            {activeTab === 'overview' && (
              <>
                {/* Welcome heading */}
                <section className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-merit-text">
                      Developer analytics
                    </h1>
                    <p className="mt-1 max-w-2xl text-[13.5px] text-merit-subtle">
                      Live GitHub performance ranking across six registered developers using the weighted
                      MERITX formula — transparent, reproducible, and updated from real repository activity.
                    </p>
                  </div>
                  <p className="shrink-0 text-[12px] text-merit-subtle tabular-nums">
                    {payload.dataModeLabel}
                  </p>
                </section>

                {/* 4 compact KPI cards */}
                <KpiCards
                  summary={payload.summary}
                  onSelectTopDeveloper={handleSelectTop}
                />

                {/* Main Leaderboard centerpiece */}
                <LeaderboardTable
                  developers={payload.developers}
                  onSelectDeveloper={setSelectedDeveloper}
                  compact
                  onViewAll={() => setActiveTab('leaderboard')}
                />

                {/* Contribution activity chart */}
                <ActivityChart summary={payload.summary} isDark={theme === 'dark'} />

                {/* Developer activity overview + score trajectory */}
                <DeveloperOverview
                  developers={payload.developers}
                  history={payload.history}
                  languages={payload.summary.languages}
                  isDark={theme === 'dark'}
                  onSelectDeveloper={setSelectedDeveloper}
                />
              </>
            )}

            {activeTab === 'leaderboard' && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-merit-text">
                    Leaderboard
                  </h1>
                  <p className="mt-1 text-[13.5px] text-merit-subtle">
                    Sort, filter, export, or expand all six MERITX ranking criteria across the cohort.
                  </p>
                </div>
                <LeaderboardTable
                  developers={payload.developers}
                  onSelectDeveloper={setSelectedDeveloper}
                />
              </div>
            )}

            {activeTab === 'developers' && (
              <DevelopersGrid
                developers={payload.developers}
                onSelectDeveloper={setSelectedDeveloper}
              />
            )}

            {activeTab === 'methodology' && <MethodologyView payload={payload} />}
          </div>
        )}
      </main>

      {/* Subtle footer */}
      <footer className="mt-10 border-t border-merit-border bg-merit-surface/50">
        <div className="mx-auto flex max-w-[1220px] flex-col items-start justify-between gap-2 px-4 py-4 text-[12px] text-merit-subtle sm:flex-row sm:items-center sm:px-6">
          <p>
            MERITX · Engineering performance analytics for 6 registered developers.
          </p>
          <p className="tabular-nums">
            {payload
              ? `Updated ${formatTimestamp(payload.lastSynced)} · ${payload.windowDays}-day window`
              : 'Connecting to API…'}
          </p>
        </div>
      </footer>

      <DeveloperDrawer
        developer={selectedDeveloper}
        onClose={() => setSelectedDeveloper(null)}
        isDark={theme === 'dark'}
      />
    </div>
  );
}

export default App;
