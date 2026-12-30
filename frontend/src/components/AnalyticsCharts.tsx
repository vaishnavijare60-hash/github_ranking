import { memo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExternalLink, GitFork, Star } from 'lucide-react';
import type { DashboardSummary, DeveloperRecord } from '../types';
import { formatRelativeTime, getLanguageColor } from '../utils';

interface AnalyticsChartsProps {
  summary: DashboardSummary;
  developers: DeveloperRecord[];
  isDark: boolean;
  onSelectDeveloper: (username: string) => void;
}

export const AnalyticsCharts = memo(function AnalyticsCharts({
  summary,
  developers,
  isDark,
  onSelectDeveloper,
}: AnalyticsChartsProps) {
  const accentColor = isDark ? '#7A86C8' : '#5965A8';
  const gridColor = isDark ? '#262B36' : '#ECEEF3';
  const axisTextColor = isDark ? '#8890A0' : '#737985';
  const tooltipBg = isDark ? '#222630' : '#FFFFFF';
  const tooltipBorder = isDark ? '#323846' : '#E2E5EC';

  const consistencyData = [...developers]
    .sort((a, b) => b.metrics.consistency - a.metrics.consistency)
    .map((d) => ({
      name: d.displayName,
      username: d.username,
      consistency: d.metrics.consistency,
      activeDays: d.metrics.activeDays,
    }));

  const recentRepos = summary.recentRepositories || [];
  const languages = summary.languages || [];

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-3" aria-label="Additional repository and language analytics">
      {/* Contribution Consistency */}
      <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
          Contribution consistency
        </h2>
        <p className="mt-0.5 text-[12.5px] text-merit-subtle">
          Weekly cadence stability index (0–100%).
        </p>

        <div className="mt-4 h-[210px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={consistencyData}
              layout="vertical"
              margin={{ top: 4, right: 12, left: 6, bottom: 0 }}
            >
              <CartesianGrid horizontal={false} stroke={gridColor} strokeDasharray="3 3" />
              <XAxis
                type="number"
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: axisTextColor, fontSize: 11 }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={76}
                axisLine={false}
                tickLine={false}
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
                formatter={(val: number) => [`${val.toFixed(1)}%`, 'Consistency']}
              />
              <Bar
                dataKey="consistency"
                fill={accentColor}
                radius={[0, 3, 3, 0]}
                maxBarSize={14}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Language Distribution */}
      <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
          Language distribution
        </h2>
        <p className="mt-0.5 text-[12.5px] text-merit-subtle">
          Owned non-fork repositories by primary language.
        </p>

        {languages.length === 0 ? (
          <div className="mt-4 flex h-[210px] items-center justify-center rounded-md border border-dashed border-merit-border text-[12.5px] text-merit-subtle">
            No language metadata recorded.
          </div>
        ) : (
          <div className="mt-4 h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={languages.slice(0, 6)}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 6, bottom: 0 }}
              >
                <CartesianGrid horizontal={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisTextColor, fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={84}
                  axisLine={false}
                  tickLine={false}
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
                  formatter={(val: number) => [val, 'Repositories']}
                />
                <Bar dataKey="count" radius={[0, 3, 3, 0]} maxBarSize={14} isAnimationActive={false}>
                  {languages.slice(0, 6).map((lang) => (
                    <Cell key={lang.name} fill={getLanguageColor(lang.name)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent Repository Activity */}
      <div className="flex flex-col rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
          Repository activity
        </h2>
        <p className="mt-0.5 text-[12.5px] text-merit-subtle">
          Most recently updated owned repositories.
        </p>

        <div className="mt-3.5 flex-1 divide-y divide-merit-border overflow-hidden rounded-md border border-merit-border">
          {recentRepos.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12.5px] text-merit-subtle">
              No recent repository pushes recorded.
            </div>
          ) : (
            recentRepos.slice(0, 5).map((repo) => (
              <div
                key={repo.fullName}
                className="flex items-start justify-between gap-2.5 px-3 py-2.5 transition-colors hover:bg-merit-hover"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectDeveloper(repo.ownerUsername)}
                      className="shrink-0"
                      title={`View ${repo.ownerName}'s profile`}
                    >
                      {repo.ownerAvatar && (
                        <img
                          src={repo.ownerAvatar}
                          alt={repo.ownerName}
                          className="h-4 w-4 rounded-full object-cover"
                        />
                      )}
                    </button>
                    <a
                      href={repo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-w-0 items-center gap-1 truncate font-mono text-[12px] font-medium text-merit-text hover:text-merit-accent hover:underline"
                    >
                      <span className="truncate">{repo.name}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-50" />
                    </a>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-[11px] text-merit-subtle tabular-nums">
                    {repo.language && (
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: getLanguageColor(repo.language) }}
                        />
                        {repo.language}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5">
                      <Star className="h-2.5 w-2.5" />
                      {repo.stars}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <GitFork className="h-2.5 w-2.5" />
                      {repo.forks}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 text-[10.5px] text-merit-subtle tabular-nums">
                  {formatRelativeTime(repo.pushedAt)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
});
