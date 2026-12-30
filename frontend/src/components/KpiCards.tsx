import { Award, FolderGit2, GitCommitHorizontal, TrendingUp } from 'lucide-react';
import type { DashboardSummary } from '../types';
import { formatNumber } from '../utils';

interface KpiCardsProps {
  summary: DashboardSummary;
  onSelectTopDeveloper: (username: string) => void;
}

export function KpiCards({ summary, onSelectTopDeveloper }: KpiCardsProps) {
  const top = summary.topDeveloper;

  return (
    <section
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      aria-label="Cohort summary statistics"
    >
      {/* Card 1: Top Developer */}
      <button
        type="button"
        onClick={() => top && onSelectTopDeveloper(top.username)}
        className="group flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 text-left shadow-soft transition-colors hover:border-merit-border-strong"
      >
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-merit-muted">Top developer</span>
          <Award className="h-4 w-4 text-merit-gold" aria-hidden="true" />
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          {top?.avatarUrl ? (
            <img
              src={top.avatarUrl}
              alt={top.displayName}
              className="h-7 w-7 shrink-0 rounded-full border border-merit-gold-border object-cover"
            />
          ) : (
            <div className="h-7 w-7 shrink-0 rounded-full bg-merit-elevated" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-semibold leading-tight tracking-[-0.015em] text-merit-text group-hover:text-merit-accent">
              {top?.displayName || '—'}
            </p>
            <p className="mt-0.5 truncate text-[12px] text-merit-subtle tabular-nums">
              @{top?.username || '—'} · Score {top ? top.score.toFixed(1) : '—'}
            </p>
          </div>
        </div>
      </button>

      {/* Card 2: Total Commits */}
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
            {summary.totalYearlyContributions
              ? `Last ${summary.windowDays}d · ${formatNumber(summary.totalYearlyContributions)} in 12m`
              : `Trailing ${summary.windowDays}-day window · ${summary.registeredCount} devs`}
          </p>
        </div>
      </div>

      {/* Card 3: Average Score */}
      <div className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-merit-muted">Avg. MERITX score</span>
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

      {/* Card 4: Active Repositories */}
      <div className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-merit-muted">Active repositories</span>
          <FolderGit2 className="h-4 w-4 text-merit-slate" aria-hidden="true" />
        </div>
        <div className="mt-3">
          <p className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-merit-text tabular-nums">
            {formatNumber(summary.totalActiveRepos)}
          </p>
          <p className="mt-1 text-[12px] text-merit-subtle tabular-nums">
            {formatNumber(summary.totalPublicRepos)} public repos · {formatNumber(summary.totalStars)} stars
          </p>
        </div>
      </div>
    </section>
  );
}
