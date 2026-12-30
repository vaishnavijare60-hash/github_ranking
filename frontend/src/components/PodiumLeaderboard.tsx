import { memo, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Code2,
  Crown,
  Flame,
  FolderGit2,
  GitCommitHorizontal,
  GitPullRequest,
  MessageSquareWarning,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import type { DashboardSummary, DeveloperRecord, TimeWindow } from '../types';
import { formatNumber, formatRelativeTime } from '../utils';

interface PodiumLeaderboardProps {
  summary: DashboardSummary;
  developers: DeveloperRecord[];
  windowDays: TimeWindow;
  onWindowChange: (w: TimeWindow) => void;
  isFilteringWindow?: boolean;
  onSelectDeveloper: (username: string) => void;
  onViewAllLeaderboard: () => void;
}

const WINDOW_OPTIONS: Array<{ value: TimeWindow; label: string }> = [
  { value: 7, label: '7d' },
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
  { value: 365, label: '12m' },
];

export const PodiumLeaderboard = memo(function PodiumLeaderboard({
  summary,
  developers,
  windowDays,
  onWindowChange,
  isFilteringWindow = false,
  onSelectDeveloper,
  onViewAllLeaderboard,
}: PodiumLeaderboardProps) {
  const [mode, setMode] = useState<'score' | 'commits'>('score');

  const ranked = useMemo(() => {
    return [...developers].sort((a, b) => {
      if (mode === 'commits') {
        if (b.metrics.commits !== a.metrics.commits) return b.metrics.commits - a.metrics.commits;
        return b.metrics.activeDays - a.metrics.activeDays;
      }
      if (b.score !== a.score) return b.score - a.score;
      return b.metrics.commits - a.metrics.commits;
    });
  }, [developers, mode]);

  const top3 = ranked.slice(0, 3);
  const rest = ranked.slice(3);
  // Display podium order: #2 left, #1 center elevated, #3 right
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  const contributorsByCommits = useMemo(
    () => [...developers].sort((a, b) => b.metrics.commits - a.metrics.commits),
    [developers],
  );

  const recentActivity = summary.recentActivity || [];
  const totalWindowContributions = summary.totalContributions ?? summary.totalCommits;

  return (
    <div className="space-y-5">
      {/* 4-Stat Horizontal Editorial Ribbon */}
      <section
        className="grid grid-cols-2 divide-y divide-merit-border overflow-hidden rounded-xl border border-merit-border bg-merit-surface shadow-soft sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        aria-label="Platform statistics"
      >
        {[
          {
            label: 'Developers',
            value: formatNumber(summary.registeredCount),
            icon: <Users className="h-5 w-5 text-merit-accent" />,
          },
          {
            label: `Total Commits (${windowDays === 365 ? '12m' : `${windowDays}d`})`,
            value: formatNumber(summary.totalCommits),
            icon: <Code2 className="h-5 w-5 text-merit-yellow" />,
          },
          {
            label: 'Public Repositories',
            value: formatNumber(summary.totalPublicRepos),
            icon: <FolderGit2 className="h-5 w-5 text-merit-accent" />,
          },
          {
            label: 'Contributions',
            value: formatNumber(totalWindowContributions),
            icon: <Trophy className="h-5 w-5 text-merit-yellow" />,
          },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3.5 px-5 py-4 sm:justify-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-merit-border bg-merit-bg">
              {stat.icon}
            </div>
            <div className="min-w-0">
              <p className="font-display text-[28px] font-extrabold leading-none tracking-[0.01em] text-merit-text tabular-nums">
                {stat.value}
              </p>
              <p className="mt-1 truncate text-[11.5px] font-medium text-merit-subtle">
                {stat.label}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Main Editorial 2-Column Layout matching reference */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.68fr_1fr]" id="meritx-leaderboard">
        {/* LEFT: Podium Leaderboard */}
        <section
          className={`overflow-hidden rounded-xl border border-merit-border bg-merit-surface p-5 shadow-soft transition-opacity ${
            isFilteringWindow ? 'opacity-75' : ''
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-[24px] font-extrabold uppercase leading-none tracking-[0.02em] text-merit-text">
                <Trophy className="h-5 w-5 text-merit-accent" />
                Leaderboard
              </h2>
              <p className="mt-1.5 text-[12.5px] text-merit-subtle">
                {mode === 'commits'
                  ? 'Ranking developers strictly by total commits'
                  : 'Ranking developers by weighted MERITX score'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-md border border-merit-border bg-merit-bg p-0.5 text-[11.5px]">
                {WINDOW_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onWindowChange(opt.value)}
                    className={`rounded px-2 py-1 font-semibold transition-colors ${
                      windowDays === opt.value
                        ? 'bg-merit-surface text-merit-text'
                        : 'text-merit-subtle hover:text-merit-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-md border border-merit-border bg-merit-bg p-0.5 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => setMode('score')}
                  className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                    mode === 'score'
                      ? 'bg-merit-accent text-white'
                      : 'text-merit-subtle hover:text-merit-text'
                  }`}
                >
                  Score
                </button>
                <button
                  type="button"
                  onClick={() => setMode('commits')}
                  className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                    mode === 'commits'
                      ? 'bg-merit-accent text-white'
                      : 'text-merit-subtle hover:text-merit-text'
                  }`}
                >
                  Commits
                </button>
              </div>

              <button
                type="button"
                onClick={onViewAllLeaderboard}
                className="inline-flex items-center gap-1 rounded-md border border-merit-accent/40 bg-merit-accent-soft px-2.5 py-1.5 text-[11.5px] font-semibold text-merit-accent transition-colors hover:bg-merit-accent hover:text-white"
              >
                View All
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Top 3 Podium Cards (#2 left, #1 center elevated, #3 right) */}
          <div className="mt-6 grid grid-cols-1 items-end gap-3.5 sm:grid-cols-3">
            {podiumOrder.map((dev) => {
              const rank = ranked.findIndex((r) => r.username === dev.username) + 1;
              const isFirst = rank === 1;

              return (
                <button
                  key={dev.username}
                  type="button"
                  onClick={() => onSelectDeveloper(dev.username)}
                  className={`group relative flex flex-col items-center rounded-xl border px-4 text-center transition-all hover:-translate-y-0.5 ${
                    isFirst
                      ? 'order-first border-merit-accent bg-merit-bg py-6 shadow-pink sm:order-none sm:py-7'
                      : 'border-merit-border bg-merit-bg py-5 hover:border-merit-yellow'
                  }`}
                >
                  {/* Large rank numeral top-left */}
                  <span
                    className={`absolute left-3.5 top-2.5 font-display text-[36px] font-black leading-none tabular-nums ${
                      isFirst ? 'text-merit-accent' : 'text-merit-yellow'
                    }`}
                  >
                    {rank}
                  </span>

                  {/* Crown badge on #1 */}
                  {isFirst && (
                    <span
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-merit-accent text-white shadow-pink"
                      aria-hidden="true"
                    >
                      <Crown className="h-4 w-4" />
                    </span>
                  )}

                  <img
                    src={dev.profile.avatarUrl}
                    alt={dev.displayName}
                    className={`mt-2 shrink-0 rounded-full object-cover ring-2 ${
                      isFirst
                        ? 'h-20 w-20 ring-merit-accent'
                        : 'h-16 w-16 ring-merit-border-strong'
                    }`}
                  />

                  <p className="mt-3 text-[15.5px] font-bold text-merit-text group-hover:text-merit-accent">
                    {dev.displayName}
                  </p>
                  <p className="font-mono text-[11.5px] text-merit-subtle">@{dev.username}</p>

                  <span
                    className={`mt-3.5 inline-flex items-center rounded-full px-3.5 py-1 text-[12px] font-bold tabular-nums ${
                      isFirst
                        ? 'bg-merit-accent text-white'
                        : 'border border-merit-yellow/50 bg-merit-yellow-soft text-merit-yellow'
                    }`}
                  >
                    {mode === 'commits'
                      ? `${formatNumber(dev.metrics.commits)} commits`
                      : `${formatNumber(dev.metrics.commits)} commits`}
                  </span>

                  <p className="mt-2 text-[11px] font-medium text-merit-muted tabular-nums">
                    Score {dev.score.toFixed(1)} · {dev.repoStats.ownedCount} repos
                  </p>
                </button>
              );
            })}
          </div>

          {/* Ranks #4–#6 sleek table */}
          {rest.length > 0 && (
            <div className="mt-5 overflow-x-auto rounded-lg border border-merit-border">
              <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-merit-border bg-merit-bg/70 text-[10.5px] font-bold uppercase tracking-[0.08em] text-merit-subtle">
                    <th className="w-10 px-4 py-2.5">#</th>
                    <th className="px-3 py-2.5">Developer</th>
                    <th className="px-3 py-2.5 text-right">Commits</th>
                    <th className="px-3 py-2.5 text-right">Repos</th>
                    <th className="px-3 py-2.5 text-right">Contributions</th>
                    <th className="px-4 py-2.5 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-merit-border">
                  {rest.map((dev, idx) => {
                    const rank = idx + 4;
                    return (
                      <tr
                        key={dev.username}
                        onClick={() => onSelectDeveloper(dev.username)}
                        className="cursor-pointer transition-colors hover:bg-merit-hover"
                      >
                        <td className="px-4 py-3 font-semibold text-merit-subtle tabular-nums">
                          {rank}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={dev.profile.avatarUrl}
                              alt={dev.displayName}
                              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-merit-border"
                            />
                            <div className="min-w-0">
                              <span className="font-semibold text-merit-text">
                                {dev.displayName}
                              </span>{' '}
                              <span className="font-mono text-[11.5px] text-merit-subtle">
                                @{dev.username}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-merit-text tabular-nums">
                          {formatNumber(dev.metrics.commits)}
                        </td>
                        <td className="px-3 py-3 text-right text-merit-muted tabular-nums">
                          {dev.profile.publicRepos}
                        </td>
                        <td className="px-3 py-3 text-right text-merit-muted tabular-nums">
                          {formatNumber(dev.metrics.totalContributions ?? dev.metrics.commits)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-merit-accent tabular-nums">
                          {dev.score.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* RIGHT: TOP CONTRIBUTORS + RECENT ACTIVITY */}
        <aside className="flex flex-col gap-5">
          {/* TOP CONTRIBUTORS */}
          <section className="rounded-xl border border-merit-border bg-merit-surface p-5 shadow-soft">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-[20px] font-extrabold uppercase leading-none tracking-[0.02em] text-merit-text">
                <Flame className="h-4 w-4 text-merit-accent" />
                Top Contributors
              </h2>
              <button
                type="button"
                onClick={onViewAllLeaderboard}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-merit-accent hover:underline"
              >
                View All <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="divide-y divide-merit-border">
              {contributorsByCommits.map((dev, idx) => (
                <button
                  key={dev.username}
                  type="button"
                  onClick={() => onSelectDeveloper(dev.username)}
                  className="flex w-full items-center justify-between gap-2.5 py-2.5 text-left transition-colors hover:text-merit-accent"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`w-4 text-[12px] font-bold tabular-nums ${
                        idx === 0 ? 'text-merit-accent' : idx < 3 ? 'text-merit-yellow' : 'text-merit-subtle'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <img
                      src={dev.profile.avatarUrl}
                      alt={dev.displayName}
                      className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-merit-border"
                    />
                    <span className="truncate text-[13px] font-semibold text-merit-text">
                      {dev.displayName}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 text-[12px] font-bold tabular-nums ${
                      idx === 0 ? 'text-merit-accent' : idx < 3 ? 'text-merit-yellow' : 'text-merit-muted'
                    }`}
                  >
                    {formatNumber(dev.metrics.commits)} commits
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* RECENT ACTIVITY */}
          <section className="flex-1 rounded-xl border border-merit-border bg-merit-surface p-5 shadow-soft">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-[20px] font-extrabold uppercase leading-none tracking-[0.02em] text-merit-text">
                <Zap className="h-4 w-4 text-merit-accent" />
                Recent Activity
              </h2>
              <span className="text-[11px] font-medium text-merit-subtle">
                {recentActivity.length} events
              </span>
            </div>

            {recentActivity.length === 0 ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-merit-border bg-merit-bg px-3.5 py-4 text-[12px] leading-relaxed text-merit-muted">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-merit-yellow" />
                <p>
                  No public GitHub events cached yet. Click <strong className="text-merit-text">Sync</strong> when API quota resets or add <code className="font-mono text-[11px]">GITHUB_TOKEN</code> to populate live push, PR, and issue events.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-merit-border">
                {recentActivity.slice(0, 5).map((ev) => (
                  <li key={ev.id} className="flex items-start gap-2.5 py-2.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-merit-border bg-merit-bg">
                      {ev.type === 'commit' ? (
                        <GitCommitHorizontal className="h-3.5 w-3.5 text-merit-accent" />
                      ) : ev.type === 'pr' ? (
                        <GitPullRequest className="h-3.5 w-3.5 text-merit-yellow" />
                      ) : ev.type === 'issue' ? (
                        <MessageSquareWarning className="h-3.5 w-3.5 text-merit-accent" />
                      ) : (
                        <FolderGit2 className="h-3.5 w-3.5 text-merit-yellow" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 text-[12px]">
                      <p className="truncate text-merit-muted">
                        <strong className="font-semibold text-merit-text">{ev.developerName}</strong>{' '}
                        {ev.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-merit-subtle tabular-nums">
                        {formatRelativeTime(ev.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
});
