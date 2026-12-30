import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRightLeft } from 'lucide-react';
import type { DeveloperRecord } from '../types';
import { formatMonthLabel, formatNumber, getRankStyle } from '../utils';

interface DeveloperCompareProps {
  developers: DeveloperRecord[];
  isDark: boolean;
  onSelectDeveloper: (username: string) => void;
}

export function DeveloperCompare({
  developers,
  isDark,
  onSelectDeveloper,
}: DeveloperCompareProps) {
  const [userA, setUserA] = useState(developers[0]?.username || 'FreakyAdy');
  const [userB, setUserB] = useState(developers[1]?.username || 'ShreeshantXD');

  const devA = developers.find((d) => d.username === userA) || developers[0];
  const devB = developers.find((d) => d.username === userB) || developers[1] || developers[0];

  const colorA = isDark ? '#FF2E7E' : '#E61F6F';
  const colorB = isDark ? '#FFD13B' : '#C79400';
  const gridColor = isDark ? '#1E2540' : '#E5E8F2';
  const axisTextColor = isDark ? '#8C96B8' : '#5E6680';
  const tooltipBg = isDark ? '#141930' : '#FFFFFF';
  const tooltipBorder = isDark ? '#2D3760' : '#D9DFEE';

  const categoryData = useMemo(() => {
    if (!devA || !devB) return [];
    const SHORT_LABELS: Record<string, string> = {
      commits: 'Commits',
      consistency: 'Consistency',
      activeDays: 'Active days',
      repositoryContributions: 'Repos',
      pullRequests: 'PRs',
      issues: 'Issues',
    };
    return devA.breakdown.map((factorA) => {
      const factorB = devB.breakdown.find((f) => f.key === factorA.key);
      return {
        category: SHORT_LABELS[factorA.key] || factorA.label,
        [devA.displayName]: factorA.weightedPoints,
        [devB.displayName]: factorB?.weightedPoints ?? 0,
        max: factorA.percentage,
      };
    });
  }, [devA, devB]);

  const monthlyData = useMemo(() => {
    if (!devA || !devB) return [];
    const byMonth = new Map<string, { month: string; label: string; a: number; b: number }>();
    for (const pt of (devA.monthlyActivity || []).slice(-12)) {
      byMonth.set(pt.month, {
        month: pt.month,
        label: formatMonthLabel(pt.month),
        a: pt.total,
        b: 0,
      });
    }
    for (const pt of (devB.monthlyActivity || []).slice(-12)) {
      const existing = byMonth.get(pt.month) || {
        month: pt.month,
        label: formatMonthLabel(pt.month),
        a: 0,
        b: 0,
      };
      existing.b = pt.total;
      byMonth.set(pt.month, existing);
    }
    return Array.from(byMonth.values()).sort((x, y) => x.month.localeCompare(y.month));
  }, [devA, devB]);

  if (!devA || !devB) return null;

  const comparisonRows = [
    { label: 'Overall MERITX score', a: devA.score, b: devB.score, fmt: (v: number) => `${v.toFixed(1)} / 100` },
    { label: 'Window commits', a: devA.metrics.commits, b: devB.metrics.commits, fmt: formatNumber },
    {
      label: 'Lifetime commits',
      a: devA.commitPeriods?.lifetime.commits ?? devA.metrics.commits,
      b: devB.commitPeriods?.lifetime.commits ?? devB.metrics.commits,
      fmt: formatNumber,
    },
    { label: 'Contribution consistency', a: devA.metrics.consistency, b: devB.metrics.consistency, fmt: (v: number) => `${v.toFixed(1)}%` },
    { label: 'Active days', a: devA.metrics.activeDays, b: devB.metrics.activeDays, fmt: formatNumber },
    { label: 'Longest streak (days)', a: devA.streaks.longest, b: devB.streaks.longest, fmt: formatNumber },
    { label: 'Public repositories', a: devA.profile.publicRepos, b: devB.profile.publicRepos, fmt: formatNumber },
    { label: 'Owned repo stars', a: devA.repoStats.totalStars, b: devB.repoStats.totalStars, fmt: formatNumber },
    { label: 'Pull requests (merged)', a: devA.metrics.pullRequests, b: devB.metrics.pullRequests, fmt: (v: number, isA?: boolean) => `${v} (${(isA ? devA : devB).metrics.mergedPullRequests || 0})` },
    { label: 'Issues', a: devA.metrics.issues, b: devB.metrics.issues, fmt: formatNumber },
  ];

  const handleSwap = () => {
    setUserA(userB);
    setUserB(userA);
  };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-merit-text">
          Compare developers
        </h1>
        <p className="mt-1 text-[13.5px] text-merit-subtle">
          Side-by-side comparison of any two registered developers across scoring categories, commits, consistency, repositories, and pull requests.
        </p>
      </div>

      {/* Selector bar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        {[
          { dev: devA, value: userA, onChange: setUserA, dotColor: colorA, label: 'Developer A' },
          null,
          { dev: devB, value: userB, onChange: setUserB, dotColor: colorB, label: 'Developer B' },
        ].map((slot) => {
          if (!slot) {
            return (
              <button
                key="swap"
                type="button"
                onClick={handleSwap}
                className="mx-auto inline-flex h-9 w-9 items-center justify-center rounded-md border border-merit-border bg-merit-surface text-merit-muted shadow-soft transition-colors hover:bg-merit-hover hover:text-merit-text"
                aria-label="Swap developers"
                title="Swap developers"
              >
                <ArrowRightLeft className="h-4 w-4" />
              </button>
            );
          }

          const rankStyle = getRankStyle(slot.dev.scoreRank ?? slot.dev.rank);
          return (
            <div
              key={slot.label}
              className="flex flex-col gap-3 rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-merit-subtle">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: slot.dotColor }} />
                  {slot.label}
                </span>
                <select
                  value={slot.value}
                  onChange={(e) => slot.onChange(e.target.value)}
                  aria-label={`Select ${slot.label}`}
                  className="h-8 rounded-md border border-merit-border bg-merit-bg px-2 text-[12.5px] font-medium text-merit-text focus:border-merit-accent focus:outline-none"
                >
                  {developers.map((d) => (
                    <option key={d.username} value={d.username}>
                      {d.displayName} (@{d.username})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => onSelectDeveloper(slot.dev.username)}
                className="flex items-center justify-between gap-3 text-left group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={slot.dev.profile.avatarUrl}
                    alt={slot.dev.displayName}
                    className={`h-11 w-11 shrink-0 rounded-full object-cover ${rankStyle.ringClass}`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-merit-text group-hover:text-merit-accent">
                      {slot.dev.displayName}
                    </p>
                    <p className="font-mono text-[12px] text-merit-subtle">@{slot.dev.username}</p>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${rankStyle.badgeClass}`}>
                    Score #{slot.dev.scoreRank ?? slot.dev.rank}
                  </span>
                  <p className="mt-1 text-[18px] font-semibold leading-none text-merit-text">
                    {slot.dev.score.toFixed(1)}
                  </p>
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* Head-to-head metric table */}
      <div className="overflow-hidden rounded-lg border border-merit-border bg-merit-surface shadow-soft">
        <div className="border-b border-merit-border px-5 py-3.5">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
            Head-to-head metrics
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-merit-border bg-merit-bg/60 text-[11.5px] font-medium text-merit-subtle">
                <th className="px-5 py-2.5 text-left">Metric</th>
                <th className="px-4 py-2.5 text-right">{devA.displayName}</th>
                <th className="w-[140px] px-4 py-2.5 text-center">Balance</th>
                <th className="px-5 py-2.5 text-left">{devB.displayName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-merit-border tabular-nums">
              {comparisonRows.map((row) => {
                const max = Math.max(row.a, row.b, 1);
                const aWins = row.a > row.b;
                const bWins = row.b > row.a;
                return (
                  <tr key={row.label} className="hover:bg-merit-hover">
                    <td className="px-5 py-3 font-medium text-merit-muted">{row.label}</td>
                    <td className={`px-4 py-3 text-right ${aWins ? 'font-semibold text-merit-text' : 'text-merit-subtle'}`}>
                      {row.fmt(row.a, true)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <div className="flex h-1.5 flex-1 justify-end overflow-hidden rounded-l-full bg-merit-elevated">
                          <div style={{ width: `${(row.a / max) * 100}%`, backgroundColor: colorA }} />
                        </div>
                        <div className="flex h-1.5 flex-1 justify-start overflow-hidden rounded-r-full bg-merit-elevated">
                          <div style={{ width: `${(row.b / max) * 100}%`, backgroundColor: colorB }} />
                        </div>
                      </div>
                    </td>
                    <td className={`px-5 py-3 text-left ${bWins ? 'font-semibold text-merit-text' : 'text-merit-subtle'}`}>
                      {row.fmt(row.b, false)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category score chart + Monthly contribution comparison */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
            Category score points earned
          </h2>
          <p className="mt-0.5 text-[12.5px] text-merit-subtle">
            Weighted points earned across all six MERITX categories.
          </p>
          <div className="mt-4 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis
                  dataKey="category"
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisTextColor, fontSize: 11 }}
                  dy={6}
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: axisTextColor, fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey={devA.displayName} fill={colorA} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                <Bar dataKey={devB.displayName} fill={colorB} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
            Monthly contribution overlay
          </h2>
          <p className="mt-0.5 text-[12.5px] text-merit-subtle">
            Trailing 12-month contribution cadence comparison.
          </p>
          <div className="mt-4 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisTextColor, fontSize: 11 }}
                  dy={6}
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: axisTextColor, fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Line type="monotone" dataKey="a" name={devA.displayName} stroke={colorA} strokeWidth={2} dot={{ r: 2.5 }} isAnimationActive={false} />
                <Line type="monotone" dataKey="b" name={devB.displayName} stroke={colorB} strokeWidth={2} dot={{ r: 2.5 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
