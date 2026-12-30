import { useEffect, useState } from 'react';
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
import { Clock } from 'lucide-react';
import { fetchHistory } from '../api';
import type { DeveloperRecord, HistoryResponse, HistorySnapshot } from '../types';
import { formatShortDate, getLanguageColor, pluralize } from '../utils';

interface DeveloperOverviewProps {
  developers: DeveloperRecord[];
  history: HistorySnapshot[];
  languages: Array<{ name: string; count: number }>;
  isDark: boolean;
  onSelectDeveloper: (dev: DeveloperRecord) => void;
}

// Restrained, non-neon chart palette for up to 6 developer series
const SERIES_COLORS_LIGHT = ['#5965A8', '#64748B', '#9A7010', '#5E7F6D', '#8E5634', '#8B93A3'];
const SERIES_COLORS_DARK = ['#7A86C8', '#8FA0B8', '#D4AB48', '#7FA18E', '#CC8F68', '#6C7585'];

export function DeveloperOverview({
  developers,
  history,
  languages,
  isDark,
  onSelectDeveloper,
}: DeveloperOverviewProps) {
  const [historyMeta, setHistoryMeta] = useState<HistoryResponse | null>(null);
  const [historyWindow, setHistoryWindow] = useState<'7d' | '30d' | '90d'>('7d');

  useEffect(() => {
    let cancelled = false;
    fetchHistory()
      .then((res) => {
        if (!cancelled) setHistoryMeta(res);
      })
      .catch(() => {
        // non-critical
      });
    return () => {
      cancelled = true;
    };
  }, [history.length]);

  const activePeriod = historyMeta?.periods?.[historyWindow];

  const accentColor = isDark ? '#7A86C8' : '#5965A8';
  const slateColor = isDark ? '#64748B' : '#94A3B8';
  const gridColor = isDark ? '#242934' : '#ECEEF3';
  const axisTextColor = isDark ? '#858E9F' : '#737985';
  const tooltipBg = isDark ? '#1B1F28' : '#FFFFFF';
  const tooltipBorder = isDark ? '#2E3442' : '#E2E5EC';

  const scoreComparison = developers.map((d) => ({
    name: d.displayName,
    username: d.username,
    score: d.score,
    consistency: d.metrics.consistency,
    activeDays: d.metrics.activeDays,
    commits: d.metrics.commits,
  }));

  const hasMultipleSnapshots = history.length >= 2;
  const lineColors = isDark ? SERIES_COLORS_DARK : SERIES_COLORS_LIGHT;

  const trendData = history.slice(-14).map((snap, idx) => {
    const row: Record<string, string | number> = {
      label: `${formatShortDate(snap.date)}${history.length > 1 && idx === history.length - 1 ? '*' : ''}`,
      timestamp: snap.timestamp,
    };
    for (const entry of snap.entries) {
      row[entry.username] = entry.score;
    }
    return row;
  });

  const totalLangRepos = languages.reduce((s, l) => s + l.count, 0);

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Developer analytics overview">
      {/* Left: Developer score & consistency overview */}
      <div className="flex flex-col rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
              Developer activity overview
            </h2>
            <p className="mt-0.5 text-[12.5px] text-merit-subtle">
              Composite MERITX score vs. contribution consistency index.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11.5px] text-merit-subtle">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: accentColor }} />
              Score
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: slateColor }} />
              Consistency
            </span>
          </div>
        </div>

        <div className="mt-4 h-[215px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={scoreComparison} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: axisTextColor, fontSize: 11.5 }}
                dy={6}
              />
              <YAxis
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: axisTextColor, fontSize: 11.5 }}
              />
              <Tooltip
                cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(23,25,31,0.03)' }}
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: '8px',
                  fontSize: '12px',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                }}
              />
              <Bar dataKey="score" name="MERITX Score" fill={accentColor} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              <Bar
                dataKey="consistency"
                name="Consistency (%)"
                fill={slateColor}
                radius={[3, 3, 0, 0]}
                maxBarSize={18}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {languages.length > 0 && (
          <div className="mt-4 border-t border-merit-border pt-3.5">
            <div className="mb-2 flex items-center justify-between text-[11.5px] text-merit-subtle">
              <span>Primary languages across owned repositories</span>
              <span className="tabular-nums">{totalLangRepos} repos</span>
            </div>
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-merit-elevated">
              {languages.map((lang) => (
                <div
                  key={lang.name}
                  style={{
                    width: `${(lang.count / totalLangRepos) * 100}%`,
                    backgroundColor: getLanguageColor(lang.name),
                  }}
                  title={`${lang.name}: ${lang.count} repositories`}
                />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] text-merit-muted">
              {languages.map((lang) => (
                <span key={lang.name} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: getLanguageColor(lang.name) }}
                  />
                  <span>{lang.name}</span>
                  <span className="text-merit-subtle tabular-nums">{lang.count}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Ranking trend over time + snapshot list */}
      <div className="flex flex-col rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">
              Score trajectory over time
            </h2>
            <p className="mt-0.5 text-[12.5px] text-merit-subtle">
              Built automatically from persisted sync snapshots ({history.length} recorded).
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-merit-border bg-merit-bg px-2 py-0.5 text-[11px] font-medium text-merit-subtle tabular-nums">
            <Clock className="h-3 w-3" />
            {history.length} snapshot{history.length === 1 ? '' : 's'}
          </span>
        </div>

        {hasMultipleSnapshots ? (
          <div className="mt-4 h-[215px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisTextColor, fontSize: 11.5 }}
                  dy={6}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisTextColor, fontSize: 11.5 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                  }}
                />
                {developers.map((dev, idx) => (
                  <Line
                    key={dev.username}
                    type="monotone"
                    dataKey={dev.username}
                    name={dev.displayName}
                    stroke={lineColors[idx % lineColors.length]}
                    strokeWidth={idx < 3 ? 2 : 1.5}
                    isAnimationActive={false}
                    dot={{ r: 2.5 }}
                    activeDot={{ r: 4 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
            <div className="rounded-md border border-dashed border-merit-border bg-merit-bg/60 px-4 py-4 text-[12.5px] leading-relaxed text-merit-muted">
              <p className="font-medium text-merit-text">Baseline snapshot recorded</p>
              <p className="mt-1 text-merit-subtle">
                MERITX stores each sync in historical snapshots. Trigger future syncs to plot score trajectories
                and rank movements across all six developers.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-merit-subtle">
                Current standing breakdown
              </p>
              <div className="divide-y divide-merit-border rounded-md border border-merit-border">
                {developers.slice(0, 6).map((dev) => (
                  <button
                    key={dev.username}
                    type="button"
                    onClick={() => onSelectDeveloper(dev)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-[12.5px] transition-colors hover:bg-merit-hover"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-4 text-[11.5px] font-medium text-merit-subtle tabular-nums">
                        #{dev.rank}
                      </span>
                      <img
                        src={dev.profile.avatarUrl}
                        alt={dev.displayName}
                        className="h-5 w-5 shrink-0 rounded-full object-cover"
                      />
                      <span className="font-medium text-merit-text">{dev.displayName}</span>
                    </div>
                    <div className="flex items-center gap-3 text-merit-subtle tabular-nums">
                      <span>{pluralize(dev.metrics.commits, 'commit')}</span>
                      <span className="w-10 text-right font-semibold text-merit-text">
                        {dev.score.toFixed(1)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {hasMultipleSnapshots && (
          <div className="mt-3 space-y-2.5 border-t border-merit-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-merit-muted">
                {developers.map((dev, idx) => (
                  <span key={dev.username} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: lineColors[idx % lineColors.length] }}
                    />
                    {dev.displayName}
                  </span>
                ))}
              </div>
              <div className="inline-flex rounded border border-merit-border bg-merit-bg p-0.5 text-[11px]">
                {(['7d', '30d', '90d'] as const).map((win) => (
                  <button
                    key={win}
                    type="button"
                    onClick={() => setHistoryWindow(win)}
                    className={`rounded px-2 py-0.5 font-medium ${
                      historyWindow === win
                        ? 'bg-merit-surface text-merit-text shadow-soft'
                        : 'text-merit-subtle hover:text-merit-text'
                    }`}
                  >
                    {win}
                  </button>
                ))}
              </div>
            </div>
            {activePeriod && (
              <p className="text-[11px] text-merit-subtle tabular-nums">
                {activePeriod.available
                  ? `${historyWindow} rank change window tracked across ${historyMeta?.count || history.length} snapshots.`
                  : activePeriod.reason}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
