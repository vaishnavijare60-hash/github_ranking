import { memo } from 'react';
import {
  Award,
  FolderGit2,
  GitCommitHorizontal,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { DashboardSummary } from '../types';
import { formatNumber, pluralize } from '../utils';

interface KpiCardsProps {
  summary: DashboardSummary;
  onSelectTopDeveloper: (username: string) => void;
}

export const KpiCards = memo(function KpiCards({
  summary,
  onSelectTopDeveloper,
}: KpiCardsProps) {
  const top = summary.topDeveloper;
  const windowLabel =
    summary.windowDays >= 365
      ? 'Last 12 months'
      : `Last ${summary.windowDays} days`;

  return (
    <section
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
      aria-label="Cohort summary statistics"
    >
      {/* 1. Top Developer */}
      <button
        type="button"
        onClick={() => top && onSelectTopDeveloper(top.username)}
        className="group flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 text-left shadow-soft transition-colors hover:border-merit-border-strong"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-medium text-merit-muted">Top developer</span>
          <span className="inline-flex items-center gap-1 rounded border border-merit-gold-border bg-merit-gold-bg px-1.5 py-0.5 text-[10.5px] font-semibold text-merit-gold">
            <Award className="h-3 w-3" />
            #1
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          {top?.avatarUrl ? (
            <img
              src={top.avatarUrl}
              alt={top.displayName}
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-merit-gold-border"
            />
          ) : (
            <div className="h-9 w-9 shrink-0 rounded-full bg-merit-elevated" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-semibold leading-tight tracking-[-0.015em] text-merit-text group-hover:text-merit-accent">
              {top?.displayName || '—'}
            </p>
            <p className="mt-0.5 truncate text-[12px] text-merit-subtle tabular-nums">
              @{top?.username || '—'} · Score {top ? top.score.toFixed(1) : '—'} ·{' '}
              {top ? formatNumber(top.commits) : '0'} commits
            </p>
          </div>
        </div>
      </button>

      {/* 2. Registered Developers */}
      <div className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-merit-muted">Registered developers</span>
          <Users className="h-4 w-4 text-merit-slate" aria-hidden="true" />
        </div>
        <div className="mt-3">
          <p className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-merit-text tabular-nums">
            {formatNumber(summary.registeredCount)}
          </p>
          <p className="mt-1 text-[12px] text-merit-subtle">
            Tracked GitHub profiles · synced cohort
          </p>
        </div>
      </div>

      {/* 3. Total Commits */}
      <div className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-merit-muted">Total commits</span>
          <GitCommitHorizontal className="h-4 w-4 text-merit-slate" aria-hidden="true" />
        </div>
        <div className="mt-3">
          <p className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-merit-text tabular-nums">
            {formatNumber(summary.totalCommits)}
          </p>
          <p className="mt-1 text-[12px] text-merit-subtle tabular-nums">
            {windowLabel}
            {summary.totalYearlyContributions && summary.windowDays < 365
              ? ` · ${formatNumber(summary.totalYearlyContributions)} in 12m`
              : ''}
          </p>
        </div>
      </div>

      {/* 4. Total Public Repositories */}
      <div className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-merit-muted">Total public repositories</span>
          <FolderGit2 className="h-4 w-4 text-merit-slate" aria-hidden="true" />
        </div>
        <div className="mt-3">
          <p className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-merit-text tabular-nums">
            {formatNumber(summary.totalPublicRepos)}
          </p>
          <p className="mt-1 text-[12px] text-merit-subtle tabular-nums">
            {formatNumber(summary.totalActiveRepos)} active in selected window
          </p>
        </div>
      </div>

      {/* 5. Total Stars */}
      <div className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-merit-muted">Total stars</span>
          <Star className="h-4 w-4 text-merit-slate" aria-hidden="true" />
        </div>
        <div className="mt-3">
          <p className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-merit-text tabular-nums">
            {formatNumber(summary.totalStars)}
          </p>
          <p className="mt-1 text-[12px] text-merit-subtle tabular-nums">
            {pluralize(summary.totalForks || 0, 'fork')} across owned repos
          </p>
        </div>
      </div>

      {/* 6. Average MERITX Score */}
      <div className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-merit-muted">Average MERITX score</span>
          <TrendingUp className="h-4 w-4 text-merit-accent" aria-hidden="true" />
        </div>
        <div className="mt-3">
          <p className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-merit-text tabular-nums">
            {summary.averageScore.toFixed(1)}
            <span className="ml-1 text-[13px] font-normal text-merit-subtle">/ 100</span>
          </p>
          <p className="mt-1 text-[12px] text-merit-subtle tabular-nums">
            Avg. consistency {summary.averageConsistency.toFixed(1)}%
          </p>
        </div>
      </div>
    </section>
  );
});
