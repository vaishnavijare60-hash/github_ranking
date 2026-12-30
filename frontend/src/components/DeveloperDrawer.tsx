import { useEffect } from 'react';
import {
  AlertCircle,
  ExternalLink,
  GitFork,
  MapPin,
  Star,
  Users,
  X,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import type { DeveloperRecord } from '../types';
import { cleanBioText, formatNumber, formatShortDate, getLanguageColor, getRankStyle, pluralize } from '../utils';

interface DeveloperDrawerProps {
  developer: DeveloperRecord | null;
  onClose: () => void;
  isDark: boolean;
}

export function DeveloperDrawer({ developer, onClose, isDark }: DeveloperDrawerProps) {
  useEffect(() => {
    if (!developer) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [developer, onClose]);

  if (!developer) return null;

  const rankStyle = getRankStyle(developer.rank);
  const miniActivity = developer.dailyActivity.slice(-30).map((d) => ({
    label: formatShortDate(d.date),
    count: d.count,
  }));

  const accentColor = isDark ? '#7A86C8' : '#5965A8';
  const tooltipBg = isDark ? '#1B1F28' : '#FFFFFF';
  const tooltipBorder = isDark ? '#2E3442' : '#E2E5EC';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${developer.displayName} score breakdown`}
    >
      {/* Backdrop */}
      <button
        type="button"
        className="fixed inset-0 bg-black/25 backdrop-blur-[1px] transition-opacity dark:bg-black/50"
        onClick={onClose}
        aria-label="Close developer drawer"
      />

      {/* Drawer panel */}
      <aside className="animate-drawer-in relative z-10 flex h-full w-full max-w-[520px] flex-col border-l border-merit-border bg-merit-surface shadow-drawer">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-merit-border px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex h-6 items-center justify-center rounded-md border px-2 text-[12px] font-semibold tabular-nums ${rankStyle.badgeClass}`}
            >
              Score #{developer.scoreRank ?? developer.rank}
            </span>
            <span className="inline-flex h-6 items-center justify-center rounded-md border border-merit-border bg-merit-bg px-2 text-[12px] font-medium text-merit-muted tabular-nums">
              Commits #{developer.commitRank ?? developer.rank}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-merit-muted transition-colors hover:bg-merit-hover hover:text-merit-text"
            aria-label="Close panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Profile header */}
          <div className="flex items-start gap-4">
            <img
              src={developer.profile.avatarUrl}
              alt={developer.displayName}
              className={`h-14 w-14 shrink-0 rounded-full object-cover ${rankStyle.ringClass}`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-merit-text">
                  {developer.displayName}
                </h2>
                <a
                  href={developer.profile.profileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[12.5px] text-merit-accent hover:underline"
                >
                  @{developer.username}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              {developer.profile.name &&
                developer.profile.name.toLowerCase() !== developer.displayName.toLowerCase() && (
                  <p className="mt-0.5 text-[12.5px] text-merit-subtle">{developer.profile.name}</p>
                )}
              {developer.profile.bio && (
                <p className="mt-2 text-[13px] leading-relaxed text-merit-muted">
                  {cleanBioText(developer.profile.bio)}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-merit-subtle">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="h-3.5 w-3.5" />
                  {formatNumber(developer.profile.followers)} followers
                </span>
                <span className="tabular-nums">
                  {formatNumber(developer.profile.publicRepos)} public repos
                </span>
                <span className="tabular-nums">
                  {formatNumber(developer.repoStats.totalStars)} stars
                </span>
                {developer.profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {developer.profile.location}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Score banner */}
          <div className="space-y-3 rounded-lg border border-merit-border bg-merit-bg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-merit-subtle">Composite MERITX score</p>
                <p className="mt-0.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-merit-text tabular-nums">
                  {developer.score.toFixed(1)}
                  <span className="ml-1.5 text-[13px] font-normal text-merit-subtle">/ 100</span>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-x-5 gap-y-1 text-right text-[12px]">
                <div>
                  <p className="text-merit-subtle">Longest streak</p>
                  <p className="font-semibold text-merit-text tabular-nums">
                    {pluralize(developer.streaks.longest, 'day')}
                  </p>
                </div>
                <div>
                  <p className="text-merit-subtle">Consistency</p>
                  <p className="font-semibold text-merit-text tabular-nums">
                    {developer.metrics.consistency.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-merit-border pt-3 text-[12px]">
              <div>
                <p className="text-[11px] text-merit-subtle">Window commits</p>
                <p className="font-semibold text-merit-text tabular-nums">
                  {formatNumber(developer.metrics.commits)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-merit-subtle">Window contributions</p>
                <p className="font-semibold text-merit-text tabular-nums">
                  {formatNumber(developer.metrics.totalContributions ?? developer.metrics.commits)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-merit-subtle">Last 12 months</p>
                <p className="font-semibold text-merit-text tabular-nums">
                  {formatNumber(developer.metrics.yearlyContributions ?? 0)}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-merit-subtle">
              Source: {developer.sourceLabel}
              {developer.windowStart && developer.windowEnd
                ? ` · ${developer.windowStart} to ${developer.windowEnd}`
                : ''}
            </p>
          </div>

          {/* Exact 6-factor score breakdown */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[13.5px] font-semibold text-merit-text">
                Why this score?
              </h3>
              <span className="text-[11.5px] text-merit-subtle">
                Exact weighted calculation (100%)
              </span>
            </div>

            <div className="divide-y divide-merit-border rounded-lg border border-merit-border">
              {developer.breakdown.map((factor) => (
                <div key={factor.key} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-merit-text">{factor.label}</span>
                      <span className="rounded bg-merit-elevated px-1.5 py-0.5 text-[10.5px] font-medium text-merit-subtle tabular-nums">
                        {factor.percentage}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 tabular-nums">
                      <span className="text-[11.5px] text-merit-subtle">
                        {factor.key === 'consistency'
                          ? `${factor.rawValue.toFixed(1)}%`
                          : `${factor.rawValue} / ${factor.cohortMax}`}
                      </span>
                      <span className="w-12 text-right font-semibold text-merit-text">
                        +{factor.weightedPoints.toFixed(1)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-merit-elevated">
                    <div
                      className="h-full rounded-full bg-merit-accent transition-all duration-300"
                      style={{ width: `${Math.max(0, Math.min(100, factor.normalized))}%` }}
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between bg-merit-bg/60 px-4 py-2.5 text-[12.5px] font-semibold">
                <span className="text-merit-text">Total composite score</span>
                <span className="text-merit-accent tabular-nums">
                  {developer.score.toFixed(1)} pts
                </span>
              </div>
            </div>
          </div>

          {/* 30-day activity mini chart */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[13.5px] font-semibold text-merit-text">
                Last 30 days activity
              </h3>
              <span className="text-[11.5px] text-merit-subtle tabular-nums">
                {developer.recentEventsCount} public events fetched
              </span>
            </div>
            <div className="h-[110px] rounded-lg border border-merit-border bg-merit-bg/50 px-3 pt-3">
              {miniActivity.some((d) => d.count > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={miniActivity} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                    <XAxis
                      dataKey="label"
                      hide
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        border: `1px solid ${tooltipBorder}`,
                        borderRadius: '6px',
                        fontSize: '11.5px',
                      }}
                      formatter={(val: number) => [val, 'Activity']}
                    />
                    <Bar dataKey="count" fill={accentColor} radius={[2, 2, 0, 0]} maxBarSize={10} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center pb-3 text-[12px] text-merit-subtle">
                  No public events recorded in the trailing 30 days.
                </div>
              )}
            </div>
          </div>

          {/* Top repositories */}
          <div>
            <h3 className="mb-2.5 text-[13.5px] font-semibold text-merit-text">
              Top owned repositories
            </h3>
            {developer.repoStats.topRepositories.length === 0 ? (
              <p className="rounded-lg border border-dashed border-merit-border px-4 py-4 text-[12.5px] text-merit-subtle">
                No public non-fork repositories listed yet.
              </p>
            ) : (
              <div className="divide-y divide-merit-border rounded-lg border border-merit-border">
                {developer.repoStats.topRepositories.map((repo) => (
                  <a
                    key={repo.fullName}
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block px-4 py-3 transition-colors hover:bg-merit-hover"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[12.5px] font-medium text-merit-text">
                        {repo.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-3 text-[11.5px] text-merit-subtle tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3" />
                          {repo.stars}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <GitFork className="h-3 w-3" />
                          {repo.forks}
                        </span>
                      </div>
                    </div>
                    {repo.description && (
                      <p className="mt-1 line-clamp-2 text-[12px] text-merit-subtle">
                        {repo.description}
                      </p>
                    )}
                    {repo.language && (
                      <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11.5px] text-merit-muted">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: getLanguageColor(repo.language) }}
                        />
                        {repo.language}
                      </div>
                    )}
                  </a>
                ))}
              </div>
            )}
          </div>

          {developer.warnings?.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-merit-border bg-merit-bg px-3.5 py-3 text-[12px] text-merit-muted">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-merit-slate" />
              <div className="space-y-1">
                {developer.warnings.map((w, idx) => (
                  <p key={idx}>{w}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
