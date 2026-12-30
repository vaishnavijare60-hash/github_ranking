import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardSummary } from '../types';
import { formatShortDate } from '../utils';

interface ActivityChartProps {
  summary: DashboardSummary;
  isDark: boolean;
}

export function ActivityChart({ summary, isDark }: ActivityChartProps) {
  const [granularity, setGranularity] = useState<'weekly' | 'daily'>('weekly');
  const [metric, setMetric] = useState<'total' | 'commits'>('total');

  const chartData = useMemo(() => {
    if (granularity === 'weekly') {
      return summary.weeklySeries.map((pt) => ({
        label: formatShortDate(pt.weekStart),
        range: `${formatShortDate(pt.weekStart)} – ${formatShortDate(pt.weekEnd)}`,
        value: metric === 'total' ? pt.total : pt.commits,
        commits: pt.commits,
        total: pt.total,
        activeDays: pt.activeDays,
      }));
    }

    // Show trailing 45 days in daily view for readable spacing
    return summary.dailySeries.slice(-45).map((pt) => ({
      label: formatShortDate(pt.date),
      range: formatShortDate(pt.date),
      value: metric === 'total' ? pt.total : pt.commits,
      commits: pt.commits,
      total: pt.total,
      activeDevelopers: pt.activeDevelopers,
    }));
  }, [summary, granularity, metric]);

  const accentColor = isDark ? '#7A86C8' : '#5965A8';
  const gridColor = isDark ? '#242934' : '#ECEEF3';
  const axisTextColor = isDark ? '#858E9F' : '#737985';
  const tooltipBg = isDark ? '#1B1F28' : '#FFFFFF';
  const tooltipBorder = isDark ? '#2E3442' : '#E2E5EC';

  const hasData = chartData.some((d) => d.value > 0);

  return (
    <section
      className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft"
      aria-label="Contribution activity chart"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
            Contribution activity
          </h2>
          <p className="mt-0.5 text-[12.5px] text-merit-subtle">
            Combined cohort {metric === 'total' ? 'events & contributions' : 'commits'} over the trailing{' '}
            {granularity === 'weekly' ? `${summary.windowDays} days (weekly)` : '45 days (daily)'}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-merit-border bg-merit-bg p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => setMetric('total')}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                metric === 'total'
                  ? 'bg-merit-surface text-merit-text shadow-soft'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              All activity
            </button>
            <button
              type="button"
              onClick={() => setMetric('commits')}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                metric === 'commits'
                  ? 'bg-merit-surface text-merit-text shadow-soft'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              Commits
            </button>
          </div>

          <div className="inline-flex rounded-md border border-merit-border bg-merit-bg p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => setGranularity('weekly')}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                granularity === 'weekly'
                  ? 'bg-merit-surface text-merit-text shadow-soft'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setGranularity('daily')}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                granularity === 'daily'
                  ? 'bg-merit-surface text-merit-text shadow-soft'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              Daily
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 h-[240px] w-full">
        {!hasData ? (
          <div className="flex h-full items-center justify-center rounded-md border border-dashed border-merit-border bg-merit-bg/50 px-4 text-center text-[13px] text-merit-subtle">
            No public contribution events recorded in this window. Add a GitHub token to pull full GraphQL calendars.
          </div>
        ) : granularity === 'weekly' ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="meritxAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={accentColor} stopOpacity={isDark ? 0.22 : 0.14} />
                  <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: axisTextColor, fontSize: 11.5 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tick={{ fill: axisTextColor, fontSize: 11.5 }}
              />
              <Tooltip
                cursor={{ stroke: gridColor, strokeWidth: 1 }}
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: '8px',
                  fontSize: '12px',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                }}
                labelFormatter={(_label, payload) => payload?.[0]?.payload?.range || ''}
                formatter={(val: number) => [val, metric === 'total' ? 'Contributions' : 'Commits']}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={accentColor}
                strokeWidth={2}
                fill="url(#meritxAreaFill)"
                isAnimationActive={false}
                activeDot={{ r: 4, fill: accentColor, stroke: tooltipBg, strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                minTickGap={22}
                tick={{ fill: axisTextColor, fontSize: 11 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tick={{ fill: axisTextColor, fontSize: 11.5 }}
              />
              <Tooltip
                cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(23,25,31,0.04)' }}
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: '8px',
                  fontSize: '12px',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                }}
                formatter={(val: number) => [val, metric === 'total' ? 'Contributions' : 'Commits']}
              />
              <Bar dataKey="value" fill={accentColor} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
