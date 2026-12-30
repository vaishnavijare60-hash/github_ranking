import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  Download,
  FileDown,
  Minus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { DeveloperRecord, SortField, TimeWindow } from '../types';
import { exportLeaderboardCsv, formatNumber, getRankStyle } from '../utils';

interface LeaderboardTableProps {
  developers: DeveloperRecord[];
  onSelectDeveloper: (dev: DeveloperRecord) => void;
  windowDays: TimeWindow;
  onWindowChange: (w: TimeWindow) => void;
  isFilteringWindow?: boolean;
  compact?: boolean;
  onViewAll?: () => void;
  onExportPdf?: () => void;
}

const WINDOW_OPTIONS: Array<{ value: TimeWindow; label: string }> = [
  { value: 7, label: '7d' },
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
  { value: 365, label: '12m' },
];

export function LeaderboardTable({
  developers,
  onSelectDeveloper,
  windowDays,
  onWindowChange,
  isFilteringWindow = false,
  compact = false,
  onViewAll,
  onExportPdf,
}: LeaderboardTableProps) {
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('score');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showBreakdownCols, setShowBreakdownCols] = useState(false);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'rank' || field === 'name' ? 'asc' : 'desc');
    }
  };

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = query
      ? developers.filter(
          (d) =>
            d.displayName.toLowerCase().includes(query) ||
            d.username.toLowerCase().includes(query) ||
            (d.profile.name || '').toLowerCase().includes(query),
        )
      : developers;

    const factor = sortOrder === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case 'rank':
          return (a.rank - b.rank) * factor;
        case 'name':
          return a.displayName.localeCompare(b.displayName) * factor;
        case 'commits':
          return (a.metrics.commits - b.metrics.commits) * factor;
        case 'activeDays':
          return (a.metrics.activeDays - b.metrics.activeDays) * factor;
        case 'repositories':
          return (a.metrics.repositoryContributions - b.metrics.repositoryContributions) * factor;
        case 'consistency':
          return (a.metrics.consistency - b.metrics.consistency) * factor;
        case 'pullRequests':
          return (a.metrics.pullRequests - b.metrics.pullRequests) * factor;
        case 'issues':
          return (a.metrics.issues - b.metrics.issues) * factor;
        case 'score':
        default:
          return (a.score - b.score) * factor;
      }
    });
  }, [developers, search, sortField, sortOrder]);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 opacity-45" aria-hidden="true" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-merit-accent" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-merit-accent" aria-hidden="true" />
    );
  };

  return (
    <section
      className="overflow-hidden rounded-lg border border-merit-border bg-merit-surface shadow-soft"
      aria-label="Developer leaderboard"
    >
      {/* Header bar */}
      <div
        className={`flex flex-col gap-3 border-b border-merit-border px-5 py-4 lg:flex-row lg:items-center lg:justify-between ${
          isFilteringWindow ? 'opacity-75' : ''
        }`}
      >
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
            {compact ? 'Developer leaderboard' : 'Full developer rankings'}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-merit-subtle">
            {sortField === 'commits'
              ? 'Ranked strictly by Total Commits (highest first). Click a developer for full profile.'
              : 'Ranked by weighted MERITX Score (30/25/15/15/10/5%). Click a developer for full profile.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Time window filter */}
          <div
            className="inline-flex rounded-md border border-merit-border bg-merit-bg p-0.5 text-[12px]"
            role="group"
            aria-label="Time window filter"
          >
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onWindowChange(opt.value)}
                className={`rounded px-2 py-1 font-medium transition-colors ${
                  windowDays === opt.value
                    ? 'bg-merit-surface text-merit-text shadow-soft'
                    : 'text-merit-muted hover:text-merit-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Dedicated ranking mode switcher: Overall Score vs Total Commits */}
          <div
            className="inline-flex rounded-md border border-merit-border bg-merit-bg p-0.5 text-[12px]"
            role="group"
            aria-label="Ranking mode"
          >
            <button
              type="button"
              onClick={() => {
                setSortField('score');
                setSortOrder('desc');
              }}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                sortField === 'score' && sortOrder === 'desc'
                  ? 'bg-merit-surface text-merit-text shadow-soft'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              Overall score
            </button>
            <button
              type="button"
              onClick={() => {
                setSortField('commits');
                setSortOrder('desc');
              }}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                sortField === 'commits' && sortOrder === 'desc'
                  ? 'bg-merit-surface text-merit-text shadow-soft'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              Total commits
            </button>
          </div>

          {!compact && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-merit-subtle" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter developers…"
                  className="h-8 w-44 rounded-md border border-merit-border bg-merit-bg pl-8 pr-2.5 text-[12.5px] text-merit-text placeholder:text-merit-subtle focus:border-merit-accent focus:outline-none sm:w-52"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowBreakdownCols((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium transition-colors ${
                  showBreakdownCols
                    ? 'border-merit-accent/40 bg-merit-accent-soft text-merit-accent'
                    : 'border-merit-border bg-merit-surface text-merit-muted hover:bg-merit-hover hover:text-merit-text'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {showBreakdownCols ? 'Compact columns' : 'All 6 factors'}
              </button>

              <button
                type="button"
                onClick={() => exportLeaderboardCsv(developers)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-merit-border bg-merit-surface px-2.5 text-[12px] font-medium text-merit-muted transition-colors hover:bg-merit-hover hover:text-merit-text"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>

              {onExportPdf && (
                <button
                  type="button"
                  onClick={onExportPdf}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-merit-border bg-merit-surface px-2.5 text-[12px] font-medium text-merit-text transition-colors hover:bg-merit-hover"
                >
                  <FileDown className="h-3.5 w-3.5 text-merit-accent" />
                  PDF
                </button>
              )}
            </>
          )}

          {compact && onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-merit-accent transition-colors hover:bg-merit-accent-soft"
            >
              Detailed view
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className={`overflow-x-auto transition-opacity ${isFilteringWindow ? 'opacity-60' : ''}`}>
        <table className="w-full min-w-[700px] border-collapse text-left">
          <thead>
            <tr className="border-b border-merit-border bg-merit-bg/60 text-[11.5px] font-medium text-merit-subtle">
              <th className="w-[82px] px-5 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('rank')}
                  className="inline-flex items-center gap-1 hover:text-merit-text"
                >
                  Rank {renderSortIcon('rank')}
                </button>
              </th>
              <th className="px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('name')}
                  className="inline-flex items-center gap-1 hover:text-merit-text"
                >
                  Developer {renderSortIcon('name')}
                </button>
              </th>
              <th className="px-4 py-2.5">GitHub username</th>
              <th className="px-4 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('commits')}
                  className="inline-flex items-center justify-end gap-1 hover:text-merit-text"
                >
                  Commits {renderSortIcon('commits')}
                </button>
              </th>
              {showBreakdownCols && !compact && (
                <th className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('consistency')}
                    className="inline-flex items-center justify-end gap-1 hover:text-merit-text"
                  >
                    Consistency {renderSortIcon('consistency')}
                  </button>
                </th>
              )}
              <th className="px-4 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('activeDays')}
                  className="inline-flex items-center justify-end gap-1 hover:text-merit-text"
                >
                  Active days {renderSortIcon('activeDays')}
                </button>
              </th>
              <th className="px-4 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('repositories')}
                  className="inline-flex items-center justify-end gap-1 hover:text-merit-text"
                >
                  Repositories {renderSortIcon('repositories')}
                </button>
              </th>
              {showBreakdownCols && !compact && (
                <>
                  <th className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('pullRequests')}
                      className="inline-flex items-center justify-end gap-1 hover:text-merit-text"
                    >
                      PRs {renderSortIcon('pullRequests')}
                    </button>
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('issues')}
                      className="inline-flex items-center justify-end gap-1 hover:text-merit-text"
                    >
                      Issues {renderSortIcon('issues')}
                    </button>
                  </th>
                </>
              )}
              <th className="w-[155px] px-5 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort('score')}
                  className="inline-flex items-center justify-end gap-1 hover:text-merit-text"
                >
                  Score {renderSortIcon('score')}
                </button>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-merit-border text-[13.5px]">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={showBreakdownCols && !compact ? 10 : 7}
                  className="px-5 py-10 text-center text-[13px] text-merit-subtle"
                >
                  No developers match “{search}”.
                </td>
              </tr>
            ) : (
              rows.map((dev, index) => {
                const displayRank =
                  sortField === 'commits' && sortOrder === 'desc'
                    ? (dev.commitRank ?? index + 1)
                    : sortField === 'score' && sortOrder === 'desc'
                      ? (dev.scoreRank ?? dev.rank)
                      : index + 1;
                const rankStyle = getRankStyle(displayRank);
                const isTopThree = displayRank <= 3;
                const showSecondaryRank =
                  dev.commitRank && dev.scoreRank && dev.commitRank !== dev.scoreRank;

                return (
                  <tr
                    key={dev.username}
                    onClick={() => onSelectDeveloper(dev)}
                    className="group cursor-pointer bg-merit-surface transition-colors hover:bg-merit-hover"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectDeveloper(dev);
                      }
                    }}
                  >
                    {/* Rank */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md border text-[12px] font-semibold tabular-nums ${rankStyle.badgeClass}`}
                        >
                          {rankStyle.label}
                        </span>
                        {sortField === 'score' && dev.rankDelta !== null && dev.rankDelta !== 0 ? (
                          <span
                            className={`text-[11px] font-medium tabular-nums ${
                              dev.rankDelta > 0 ? 'text-merit-accent' : 'text-merit-subtle'
                            }`}
                            title={
                              dev.rankDelta > 0
                                ? `Up ${dev.rankDelta} position${dev.rankDelta > 1 ? 's' : ''}`
                                : `Down ${Math.abs(dev.rankDelta)} position${Math.abs(dev.rankDelta) > 1 ? 's' : ''}`
                            }
                          >
                            {dev.rankDelta > 0 ? `↑${dev.rankDelta}` : `↓${Math.abs(dev.rankDelta)}`}
                          </span>
                        ) : (
                          <Minus className="h-2.5 w-2.5 text-merit-subtle/40" aria-hidden="true" />
                        )}
                      </div>
                    </td>

                    {/* Developer */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={dev.profile.avatarUrl}
                          alt={`${dev.displayName}'s GitHub avatar`}
                          loading="lazy"
                          className={`h-8 w-8 shrink-0 rounded-full object-cover ${
                            isTopThree ? rankStyle.ringClass : 'ring-1 ring-merit-border'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-merit-text group-hover:text-merit-accent">
                              {dev.displayName}
                            </span>
                            {displayRank === 1 && (
                              <span className="hidden rounded border border-merit-gold-border bg-merit-gold-bg px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-merit-gold sm:inline-block">
                                Lead
                              </span>
                            )}
                          </div>
                          {dev.profile.name &&
                            dev.profile.name.toLowerCase() !== dev.displayName.toLowerCase() && (
                              <p className="truncate text-[11.5px] text-merit-subtle">
                                {dev.profile.name}
                              </p>
                            )}
                        </div>
                      </div>
                    </td>

                    {/* GitHub username */}
                    <td className="px-4 py-3.5">
                      <a
                        href={dev.profile.profileUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="font-mono text-[12.5px] text-merit-muted hover:text-merit-accent hover:underline"
                      >
                        @{dev.username}
                      </a>
                    </td>

                    {/* Commits */}
                    <td
                      className="px-4 py-3.5 text-right tabular-nums"
                      title={
                        dev.metrics.yearlyContributions
                          ? `${formatNumber(dev.metrics.commits)} window commits (${formatNumber(dev.metrics.totalContributions ?? dev.metrics.commits)} total contributions in window, ${formatNumber(dev.metrics.yearlyContributions)} in last 12 months)`
                          : undefined
                      }
                    >
                      <div className="flex flex-col items-end">
                        <span className="font-medium text-merit-text">
                          {formatNumber(dev.metrics.commits)}
                        </span>
                        {showSecondaryRank && sortField === 'score' && (
                          <span className="text-[10.5px] text-merit-subtle">
                            #{dev.commitRank} commits
                          </span>
                        )}
                      </div>
                    </td>

                    {showBreakdownCols && !compact && (
                      <td className="px-4 py-3.5 text-right text-merit-muted tabular-nums">
                        {dev.metrics.consistency.toFixed(1)}%
                      </td>
                    )}

                    {/* Active days */}
                    <td className="px-4 py-3.5 text-right text-merit-muted tabular-nums">
                      {formatNumber(dev.metrics.activeDays)}
                    </td>

                    {/* Repositories */}
                    <td className="px-4 py-3.5 text-right text-merit-muted tabular-nums">
                      {formatNumber(dev.metrics.repositoryContributions)}
                    </td>

                    {showBreakdownCols && !compact && (
                      <>
                        <td className="px-4 py-3.5 text-right text-merit-muted tabular-nums">
                          {formatNumber(dev.metrics.pullRequests)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-merit-muted tabular-nums">
                          {formatNumber(dev.metrics.issues)}
                        </td>
                      </>
                    )}

                    {/* Score */}
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex items-center gap-1.5 tabular-nums">
                          {showSecondaryRank && sortField === 'commits' && (
                            <span className="text-[10.5px] text-merit-subtle">
                              #{dev.scoreRank}
                            </span>
                          )}
                          <span className="text-[13.5px] font-semibold text-merit-text">
                            {dev.score.toFixed(1)}
                          </span>
                        </div>
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-merit-elevated">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(0, Math.min(100, dev.score))}%`,
                              backgroundColor:
                                displayRank === 1
                                  ? 'var(--rank-gold)'
                                  : displayRank === 2
                                    ? 'var(--rank-silver)'
                                    : displayRank === 3
                                      ? 'var(--rank-bronze)'
                                      : 'var(--accent)',
                            }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
