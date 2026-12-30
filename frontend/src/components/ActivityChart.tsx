import { memo, useMemo, useState } from 'react';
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
import { formatMonthLabel, formatMonthYear, formatShortDate } from '../utils';

interface ActivityChartProps {
  summary: DashboardSummary;
  isDark: boolean;
}

export const ActivityChart = memo(function ActivityChart({ summary, isDark }: ActivityChartProps) {
  const [granularity, setGranularity] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [metric, setMetric] = useState<'total' | 'commits'>('total');

  const chartData = useMemo(() => {
    if (granularity === 'monthly') {
      const monthly = summary.monthlySeries || [];
      return monthly.slice(-12).map((pt) => ({
        label: formatMonthLabel(pt.month),
        range: formatMonthYear(pt.month),
        value: metric === 'total' ? pt.total : pt.commits,
        commits: pt.commits,
        total: pt.total,
        activeDays: pt.activeDays,
      }));
    }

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
  const gridColor = isDark ? '#262B36' : '#ECEEF3';
  const axisTextColor = isDark ? '#8890A0' : '#737985';
  const tooltipBg = isDark ? '#222630' : '#FFFFFF';
  const tooltipBorder = isDark ? '#323846' : '#E2E5EC';

  const hasData = chartData.some((d) => d.value > 0);

  return (
    <section
      className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft"
      aria-label="Contribution activity chart"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
            {granularity === 'monthly' ? 'Monthly commit activity' : 'Contribution activity'}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-merit-subtle">
            Combined cohort {metric === 'total' ? 'contributions' : 'commits'} (
            {granularity === 'monthly'
              ? 'trailing 12 months'
              : granularity === 'weekly'
                ? `${summary.windowDays}-day window`
                : 'last 45 days'}
            ).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            {(['monthly', 'weekly', 'daily'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setGranularity(mode)}
                className={`rounded px-2.5 py-1 font-medium capitalize transition-colors ${
                  granularity === mode
                    ? 'bg-merit-surface text-merit-text shadow-soft'
                    : 'text-merit-muted hover:text-merit-text'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 h-[240px] w-full">
        {!hasData ? (
          <div className="flex h-full items-center justify-center rounded-md border border-dashed border-merit-border bg-merit-bg/50 px-4 text-center text-[13px] text-merit-subtle">
            No contribution activity recorded in this window.
          </div>
        ) : granularity === 'weekly' ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="meritxAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={accentColor} stopOpacity={isDark ? 0.2 : 0.12} />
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
                minTickGap={granularity === 'daily' ? 22 : 8}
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
                cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(25,27,35,0.04)' }}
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
              <Bar
                dataKey="value"
                fill={accentColor}
                radius={[3, 3, 0, 0]}
                maxBarSize={granularity === 'monthly' ? 28 : 16}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
});
