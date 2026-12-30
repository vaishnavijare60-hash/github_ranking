import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileDown,
  GitFork,
  GitMerge,
  GitPullRequest,
  MapPin,
  MessageSquareWarning,
  Search,
  Star,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchDeveloperDetail } from '../api';
import type { DeveloperRecord, RepositoryItem, TimeWindow } from '../types';
import {
  cleanBioText,
  formatMonthLabel,
  formatMonthYear,
  formatNumber,
  formatRelativeTime,
  formatTimestamp,
  getLanguageColor,
  getRankStyle,
  pluralize,
} from '../utils';
import { ContributionHeatmap } from './ContributionHeatmap';
import { ActivityTimeline } from './ActivityTimeline';
import { exportDeveloperPdfReport } from '../pdfReport';

interface DeveloperProfileProps {
  username: string;
  initialDeveloper: DeveloperRecord | null;
  windowDays: TimeWindow;
  isDark: boolean;
  onBack: () => void;
  onWindowChange: (w: TimeWindow) => void;
}

const REPOS_PER_PAGE = 6;
const WINDOW_OPTIONS: Array<{ value: TimeWindow; label: string }> = [
  { value: 7, label: '7d' },
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
  { value: 365, label: '12m' },
];

export function DeveloperProfile({
  username,
  initialDeveloper,
  windowDays,
  isDark,
  onBack,
  onWindowChange,
}: DeveloperProfileProps) {
  const [developer, setDeveloper] = useState<DeveloperRecord | null>(initialDeveloper);
  const [allRepos, setAllRepos] = useState<RepositoryItem[]>(
    initialDeveloper?.repoStats?.repositories || initialDeveloper?.repoStats?.topRepositories || [],
  );
  const [loading, setLoading] = useState(!initialDeveloper);
  const [repoSearch, setRepoSearch] = useState('');
  const [repoSort, setRepoSort] = useState<'stars' | 'updated' | 'forks'>('stars');
  const [repoPage, setRepoPage] = useState(1);
  const [exportingPdf, setExportingPdf] = useState(false);

  const handleExportPdf = async () => {
    if (!developer) return;
    setExportingPdf(true);
    try {
      await exportDeveloperPdfReport(developer, windowDays);
    } finally {
      setExportingPdf(false);
    }
  };

  useEffect(() => {
    setDeveloper(initialDeveloper);
    setAllRepos(
      initialDeveloper?.repoStats?.repositories || initialDeveloper?.repoStats?.topRepositories || [],
    );
    setRepoPage(1);
  }, [username, initialDeveloper]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchDeveloperDetail(username, windowDays, 1, 50)
      .then((res) => {
        if (cancelled) return;
        setDeveloper(res.developer);
        setAllRepos(
          res.repositories?.items?.length
            ? res.repositories.items
            : res.developer.repoStats?.repositories || res.developer.repoStats?.topRepositories || [],
        );
      })
      .catch(() => {
        // Keep initialDeveloper cached state if detail call fails
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [username, windowDays]);

  const filteredRepos = useMemo(() => {
    const q = repoSearch.trim().toLowerCase();
    const list = q
      ? allRepos.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            (r.description || '').toLowerCase().includes(q) ||
            (r.language || '').toLowerCase().includes(q),
        )
      : allRepos;

    return [...list].sort((a, b) => {
      if (repoSort === 'stars') return b.stars - a.stars || b.forks - a.forks;
      if (repoSort === 'forks') return b.forks - a.forks || b.stars - a.stars;
      return new Date(b.pushedAt || 0).getTime() - new Date(a.pushedAt || 0).getTime();
    });
  }, [allRepos, repoSearch, repoSort]);

  const totalPages = Math.max(1, Math.ceil(filteredRepos.length / REPOS_PER_PAGE));
  const safePage = Math.min(repoPage, totalPages);
  const pageRepos = filteredRepos.slice((safePage - 1) * REPOS_PER_PAGE, safePage * REPOS_PER_PAGE);

  const monthlyData = useMemo(() => {
    const series = developer?.monthlyActivity || [];
    return series.slice(-12).map((pt) => ({
      month: formatMonthLabel(pt.month),
      fullLabel: formatMonthYear(pt.month),
      contributions: pt.total,
      commits: pt.commits,
      activeDays: pt.activeDays,
    }));
  }, [developer?.monthlyActivity]);

  const heatmapData = developer?.yearlyCalendar?.length
    ? developer.yearlyCalendar
    : developer?.dailyActivity || [];

  if (!developer && loading) {
    return (
      <div className="animate-pulse space-y-5">
        <div className="h-5 w-32 rounded bg-merit-elevated" />
        <div className="h-36 rounded-lg border border-merit-border bg-merit-surface" />
        <div className="h-56 rounded-lg border border-merit-border bg-merit-surface" />
      </div>
    );
  }

  if (!developer) {
    return (
      <div className="rounded-lg border border-merit-border bg-merit-surface p-8 text-center">
        <p className="text-[14px] font-medium text-merit-text">Developer profile not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-merit-border px-3 py-1.5 text-[12.5px] font-medium text-merit-text hover:bg-merit-hover"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      </div>
    );
  }

  const rankStyle = getRankStyle(developer.scoreRank ?? developer.rank);
  const accentColor = isDark ? '#7A86C8' : '#5965A8';
  const gridColor = isDark ? '#262B36' : '#ECEEF3';
  const axisTextColor = isDark ? '#8890A0' : '#737985';
  const tooltipBg = isDark ? '#222630' : '#FFFFFF';
  const tooltipBorder = isDark ? '#323846' : '#E2E5EC';

  return (
    <div className="animate-fade-in space-y-6">
      {/* Top breadcrumb + time window selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-merit-muted transition-colors hover:bg-merit-hover hover:text-merit-text"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </button>

        <div
          className="inline-flex rounded-md border border-merit-border bg-merit-surface p-0.5 text-[12px] shadow-soft"
          role="group"
          aria-label="Profile time window"
        >
          {WINDOW_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onWindowChange(opt.value)}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                windowDays === opt.value
                  ? 'bg-merit-accent-soft text-merit-accent'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Profile Header */}
      <section className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <img
              src={developer.profile.avatarUrl}
              alt={`${developer.displayName}'s GitHub avatar`}
              className={`h-20 w-20 shrink-0 rounded-full object-cover ${rankStyle.ringClass}`}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-merit-text">
                  {developer.displayName}
                </h1>
                <span
                  className={`inline-flex h-6 items-center rounded-md border px-2 text-[11.5px] font-semibold tabular-nums ${rankStyle.badgeClass}`}
                >
                  Score #{developer.scoreRank ?? developer.rank}
                </span>
                <span className="inline-flex h-6 items-center rounded-md border border-merit-border bg-merit-bg px-2 text-[11.5px] font-medium text-merit-muted tabular-nums">
                  Commits #{developer.commitRank ?? developer.rank}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-merit-subtle">
                <a
                  href={developer.profile.profileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-merit-accent hover:underline"
                >
                  @{developer.username}
                  <ExternalLink className="h-3 w-3" />
                </a>
                {developer.profile.name &&
                  developer.profile.name.toLowerCase() !== developer.displayName.toLowerCase() && (
                    <span>{developer.profile.name}</span>
                  )}
              </div>

              {developer.profile.bio && (
                <p className="mt-2.5 max-w-2xl text-[13.5px] leading-relaxed text-merit-muted">
                  {cleanBioText(developer.profile.bio)}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-merit-subtle">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="h-3.5 w-3.5" />
                  {formatNumber(developer.profile.followers)} followers
                </span>
                {developer.profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {developer.profile.location}
                  </span>
                )}
                <span className="tabular-nums">
                  {developer.sourceLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-row items-center gap-4 border-t border-merit-border pt-4 sm:flex-col sm:items-end sm:gap-2 sm:border-t-0 sm:pt-0">
            <div className="sm:text-right">
              <p className="text-[11.5px] font-medium text-merit-subtle">Overall MERITX score</p>
              <p className="text-[32px] font-semibold leading-none tracking-[-0.03em] text-merit-text tabular-nums">
                {developer.score.toFixed(1)}
                <span className="ml-1 text-[13px] font-normal text-merit-subtle">/ 100</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-merit-border bg-merit-surface px-3 text-[12.5px] font-medium text-merit-text shadow-soft transition-colors hover:bg-merit-hover disabled:opacity-60"
              >
                <FileDown className="h-3.5 w-3.5 text-merit-accent" />
                {exportingPdf ? 'Exporting…' : 'PDF report'}
              </button>
              <a
                href={developer.profile.profileUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-merit-border bg-merit-surface px-3 text-[12.5px] font-medium text-merit-text shadow-soft transition-colors hover:bg-merit-hover"
              >
                GitHub profile
                <ExternalLink className="h-3.5 w-3.5 text-merit-muted" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Key Profile Analytics */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          { label: 'Commits', value: formatNumber(developer.metrics.commits) },
          { label: 'Active days', value: formatNumber(developer.metrics.activeDays) },
          { label: 'Consistency', value: `${developer.metrics.consistency.toFixed(1)}%` },
          { label: 'Longest streak', value: pluralize(developer.streaks.longest, 'day') },
          { label: 'Public repos', value: formatNumber(developer.profile.publicRepos) },
          {
            label: 'Stars / Forks',
            value: `${formatNumber(developer.repoStats.totalStars)} / ${formatNumber(developer.repoStats.totalForks)}`,
          },
          {
            label: 'PRs / Merged',
            value: `${formatNumber(developer.metrics.pullRequests)} / ${formatNumber(developer.metrics.mergedPullRequests || 0)}`,
            icon: <GitMerge className="h-3 w-3 text-merit-accent" />,
          },
          {
            label: 'Issues',
            value: formatNumber(developer.metrics.issues),
            icon: <MessageSquareWarning className="h-3 w-3 text-merit-slate" />,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-merit-border bg-merit-surface px-3.5 py-3 shadow-soft"
          >
            <p className="flex items-center gap-1 text-[11px] font-medium text-merit-subtle">
              {item.icon}
              <span className="truncate">{item.label}</span>
            </p>
            <p className="mt-1.5 truncate text-[15px] font-semibold text-merit-text tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      {/* Commit Statistics Breakdown — all 5 clearly labelled periods */}
      {developer.commitPeriods && (
        <section className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
          <div className="mb-3.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
                Commit statistics by period
              </h2>
              <p className="mt-0.5 text-[12px] text-merit-subtle">
                Contributions authored by @{developer.username} across GitHub ({developer.commitPeriods.timezone}) — deduplicated by date across calendar years.
              </p>
            </div>
            <span className="shrink-0 text-[11.5px] text-merit-subtle tabular-nums">
              Synced {formatTimestamp(developer.commitPeriods.lastSynced || developer.fetchedAt)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Lifetime Commits', data: developer.commitPeriods.lifetime, windowVal: null },
              { label: 'Last 12 Months', data: developer.commitPeriods.last12Months, windowVal: 365 as TimeWindow },
              { label: 'Last 90 Days', data: developer.commitPeriods.last90Days, windowVal: 90 as TimeWindow },
              { label: 'Last 30 Days', data: developer.commitPeriods.last30Days, windowVal: 30 as TimeWindow },
              { label: 'Last 7 Days', data: developer.commitPeriods.last7Days, windowVal: 7 as TimeWindow },
            ].map((item) => {
              const isSelected = item.windowVal !== null && windowDays === item.windowVal;
              return (
                <div
                  key={item.label}
                  className={`rounded-lg border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-merit-accent/50 bg-merit-accent-soft/40'
                      : 'border-merit-border bg-merit-bg/50'
                  }`}
                >
                  <p className="text-[11.5px] font-medium text-merit-muted">{item.label}</p>
                  <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.02em] text-merit-text tabular-nums">
                    {formatNumber(item.data.commits)}
                  </p>
                  <p className="mt-2 text-[11px] text-merit-subtle tabular-nums">
                    {formatNumber(item.data.contributions)} total · {pluralize(item.data.activeDays, 'active day')}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-merit-subtle tabular-nums">
                    {item.data.startDate} → {item.data.endDate}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-[11.5px] text-merit-subtle">
            Data source: <span className="font-medium text-merit-muted">{developer.commitPeriods.dataSource}</span>.
            {' '}Includes public and opted-in private contributions across GitHub; PRs/issues in the 90-day window are subtracted to avoid double counting.
          </p>
        </section>
      )}

      {/* Contribution Heatmap */}
      <section className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
              Contribution heatmap
            </h2>
            <p className="mt-0.5 text-[12.5px] text-merit-subtle">
              Actual GitHub daily contribution graph across the trailing 12 months.
            </p>
          </div>
          {developer.metrics.yearlyActiveDays !== undefined && (
            <span className="hidden rounded-md border border-merit-border bg-merit-bg px-2 py-0.5 text-[11.5px] text-merit-muted tabular-nums sm:inline-block">
              {developer.metrics.yearlyActiveDays} active days / yr
            </span>
          )}
        </div>
        <ContributionHeatmap calendar={heatmapData} />
      </section>

      {/* Monthly Activity + Exact Score Breakdown */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Monthly activity chart */}
        <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
          <div className="mb-4">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
              Monthly activity
            </h2>
            <p className="mt-0.5 text-[12.5px] text-merit-subtle">
              Total recorded contributions per calendar month.
            </p>
          </div>
          <div className="h-[245px] w-full">
            {monthlyData.some((d) => d.contributions > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: axisTextColor, fontSize: 11.5 }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fill: axisTextColor, fontSize: 11.5 }}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(25,27,35,0.03)' }}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      border: `1px solid ${tooltipBorder}`,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    labelFormatter={(_l, payload) => payload?.[0]?.payload?.fullLabel || ''}
                    formatter={(val: number) => [val, 'Contributions']}
                  />
                  <Bar
                    dataKey="contributions"
                    fill={accentColor}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={26}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-md border border-dashed border-merit-border text-[12.5px] text-merit-subtle">
                No monthly contributions recorded in the past year.
              </div>
            )}
          </div>
        </div>

        {/* Exact 6-factor score calculation */}
        <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
                MERITX score breakdown
              </h2>
              <p className="mt-0.5 text-[12.5px] text-merit-subtle">
                Exact weighted calculation for the {windowDays}-day window.
              </p>
            </div>
            <span className="font-mono text-[12px] font-semibold text-merit-accent tabular-nums">
              {developer.score.toFixed(1)} pts
            </span>
          </div>

          <div className="divide-y divide-merit-border rounded-lg border border-merit-border">
            {developer.breakdown.map((factor) => {
              const isUnavailable = factor.cohortMax === 0 && factor.rawValue === 0;
              return (
                <div key={factor.key} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-merit-text">{factor.label}</span>
                      <span className="rounded bg-merit-elevated px-1.5 py-0.5 text-[10.5px] text-merit-subtle tabular-nums">
                        max {factor.percentage} pts
                      </span>
                      {isUnavailable && (
                        <span className="rounded border border-merit-border px-1.5 py-0.5 text-[10px] text-merit-subtle">
                          No cohort data
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 tabular-nums">
                      <span className="text-[11px] text-merit-subtle">
                        {factor.key === 'consistency'
                          ? `${factor.rawValue.toFixed(1)}%`
                          : `${factor.rawValue} / ${factor.cohortMax}`}
                      </span>
                      <span className="w-[74px] text-right text-[12px] font-semibold text-merit-text">
                        {factor.weightedPoints.toFixed(1)} / {factor.percentage}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-merit-elevated">
                    <div
                      className="h-full rounded-full bg-merit-accent"
                      style={{ width: `${Math.max(0, Math.min(100, factor.normalized))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-merit-subtle">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <GitPullRequest className="h-3 w-3" />
              {developer.metrics.pullRequests} PRs authored ({developer.metrics.mergedPullRequests || 0} merged)
            </span>
            <span className="tabular-nums">
              Formula: normalized × weight · {developer.sourceLabel}
            </span>
          </div>
        </div>
      </section>

      {/* Recent Activity Timeline */}
      <ActivityTimeline
        events={developer.recentActivity || []}
        title="Developer activity timeline"
        subtitle={`Recent public GitHub events for @${developer.username}.`}
        maxItems={10}
      />

      {/* Paginated Repositories Section */}
      <section className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
              Repositories ({filteredRepos.length})
            </h2>
            <p className="mt-0.5 text-[12.5px] text-merit-subtle">
              Owned non-fork repositories fetched directly from GitHub.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-merit-subtle" />
              <input
                type="text"
                value={repoSearch}
                onChange={(e) => {
                  setRepoSearch(e.target.value);
                  setRepoPage(1);
                }}
                placeholder="Search repositories…"
                className="h-8 w-44 rounded-md border border-merit-border bg-merit-bg pl-8 pr-2.5 text-[12.5px] text-merit-text placeholder:text-merit-subtle focus:border-merit-accent focus:outline-none sm:w-52"
              />
            </div>

            <div className="inline-flex rounded-md border border-merit-border bg-merit-bg p-0.5 text-[12px]">
              {(['stars', 'updated', 'forks'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setRepoSort(key);
                    setRepoPage(1);
                  }}
                  className={`rounded px-2 py-1 font-medium capitalize transition-colors ${
                    repoSort === key
                      ? 'bg-merit-surface text-merit-text shadow-soft'
                      : 'text-merit-muted hover:text-merit-text'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>
        </div>

        {pageRepos.length === 0 ? (
          <div className="rounded-md border border-dashed border-merit-border px-4 py-8 text-center text-[13px] text-merit-subtle">
            {repoSearch ? `No repositories match “${repoSearch}”.` : 'No owned non-fork repositories found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {pageRepos.map((repo) => (
              <a
                key={repo.fullName}
                href={repo.url}
                target="_blank"
                rel="noreferrer"
                className="group flex flex-col justify-between rounded-lg border border-merit-border bg-merit-bg/40 p-4 transition-colors hover:border-merit-border-strong hover:bg-merit-hover"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[13px] font-semibold text-merit-text group-hover:text-merit-accent">
                      {repo.name}
                      <ExternalLink className="h-3 w-3 opacity-50" />
                    </span>
                    {repo.isArchived && (
                      <span className="rounded border border-merit-border px-1.5 py-0.5 text-[10px] text-merit-subtle">
                        Archived
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 line-clamp-2 min-h-[34px] text-[12.5px] leading-relaxed text-merit-subtle">
                    {repo.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-merit-border pt-2.5 text-[11.5px] text-merit-muted tabular-nums">
                  <div className="flex items-center gap-3">
                    {repo.language && (
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: getLanguageColor(repo.language) }}
                        />
                        {repo.language}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3 w-3" />
                      {repo.stars}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="h-3 w-3" />
                      {repo.forks}
                    </span>
                  </div>
                  <span className="text-merit-subtle">
                    Updated {formatRelativeTime(repo.pushedAt)}
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-merit-border pt-3 text-[12px] text-merit-subtle">
            <span className="tabular-nums">
              Page {safePage} of {totalPages} ({filteredRepos.length} repositories)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setRepoPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-merit-border bg-merit-surface px-2.5 font-medium text-merit-text transition-colors hover:bg-merit-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setRepoPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-merit-border bg-merit-surface px-2.5 font-medium text-merit-text transition-colors hover:bg-merit-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
