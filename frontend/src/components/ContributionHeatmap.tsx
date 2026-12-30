import { memo, useMemo, useState } from 'react';
import type { DailyActivityPoint } from '../types';
import { formatShortDate, pluralize } from '../utils';

interface ContributionHeatmapProps {
  calendar: DailyActivityPoint[];
}

function getLevel(count: number, maxCount: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (maxCount <= 4) {
    if (count === 1) return 1;
    if (count === 2) return 2;
    if (count === 3) return 3;
    return 4;
  }
  const ratio = count / maxCount;
  if (ratio <= 0.2) return 1;
  if (ratio <= 0.45) return 2;
  if (ratio <= 0.72) return 3;
  return 4;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const ContributionHeatmap = memo(function ContributionHeatmap({
  calendar,
}: ContributionHeatmapProps) {
  const [hovered, setHovered] = useState<{ date: string; count: number } | null>(null);

  const { weeks, monthLabels, monthlySummary, maxCount, total } = useMemo(() => {
    if (!calendar || calendar.length === 0) {
      return { weeks: [], monthLabels: [], monthlySummary: [], maxCount: 0, total: 0 };
    }

    const sorted = [...calendar].sort((a, b) => a.date.localeCompare(b.date));
    const maxVal = Math.max(0, ...sorted.map((d) => d.count));
    const sum = sorted.reduce((s, d) => s + (Number(d.count) || 0), 0);

    const monthTotals = new Map<string, number>();
    for (const day of sorted) {
      const mKey = day.date.slice(0, 7);
      monthTotals.set(mKey, (monthTotals.get(mKey) || 0) + (Number(day.count) || 0));
    }
    const summaryArr = Array.from(monthTotals.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([key, count]) => ({
        key,
        label: MONTH_NAMES[Number(key.slice(5, 7)) - 1],
        count,
      }));

    // Pad front to start on Sunday for a clean weekday-aligned grid
    const firstDate = new Date(`${sorted[0].date}T00:00:00Z`);
    const leadingEmpty = firstDate.getUTCDay();
    const padded: Array<DailyActivityPoint | null> = Array.from({ length: leadingEmpty }, () => null);
    for (const day of sorted) {
      padded.push(day);
    }

    const groupedWeeks: Array<Array<DailyActivityPoint | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      groupedWeeks.push(padded.slice(i, i + 7));
    }

    const labels: Array<{ weekIndex: number; label: string }> = [];
    let lastMonth = -1;
    groupedWeeks.forEach((week, idx) => {
      const firstReal = week.find((c) => c !== null);
      if (!firstReal) return;
      const month = Number(firstReal.date.slice(5, 7)) - 1;
      if (month !== lastMonth) {
        if (idx - (labels[labels.length - 1]?.weekIndex ?? -99) >= 3) {
          labels.push({ weekIndex: idx, label: MONTH_NAMES[month] });
        }
        lastMonth = month;
      }
    });

    return { weeks: groupedWeeks, monthLabels: labels, monthlySummary: summaryArr, maxCount: maxVal, total: sum };
  }, [calendar]);

  if (weeks.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-merit-border bg-merit-bg/50 px-4 py-8 text-center text-[13px] text-merit-subtle">
        Contribution heatmap data is not yet available for this profile.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-merit-subtle">
        <span className="tabular-nums">
          <strong className="font-semibold text-merit-text">{total.toLocaleString('en-US')}</strong>{' '}
          contributions in GitHub&apos;s trailing 52-week grid
        </span>
        <span className="min-h-[18px] text-[12px] text-merit-muted tabular-nums">
          {hovered ? (
            <>
              <strong className="font-medium text-merit-text">
                {pluralize(hovered.count, 'contribution')}
              </strong>{' '}
              on {formatShortDate(hovered.date)}, {hovered.date.slice(0, 4)}
            </>
          ) : (
            'Hover a square to inspect daily activity'
          )}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-max">
          {/* Month labels row */}
          <div className="relative mb-1.5 ml-7 h-4">
            {monthLabels.map((m) => (
              <span
                key={`${m.label}-${m.weekIndex}`}
                className="absolute top-0 text-[10.5px] text-merit-subtle"
                style={{ left: `${m.weekIndex * 14}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex items-start gap-1.5">
            {/* Weekday labels */}
            <div className="grid grid-rows-7 gap-[3px] pr-1 text-[10px] leading-[11px] text-merit-subtle">
              <span className="h-[11px]" />
              <span className="h-[11px]">Mon</span>
              <span className="h-[11px]" />
              <span className="h-[11px]">Wed</span>
              <span className="h-[11px]" />
              <span className="h-[11px]">Fri</span>
              <span className="h-[11px]" />
            </div>

            {/* Heatmap grid */}
            <div className="flex gap-[3px]">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                  {week.map((day, dIdx) => {
                    if (!day) {
                      return <div key={dIdx} className="h-[11px] w-[11px]" />;
                    }
                    const level = getLevel(day.count, maxCount);
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onMouseEnter={() => setHovered({ date: day.date, count: day.count })}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={() => setHovered({ date: day.date, count: day.count })}
                        onBlur={() => setHovered(null)}
                        aria-label={`${day.count} contributions on ${day.date}`}
                        className="h-[11px] w-[11px] rounded-[2px] border border-black/[0.04] transition-transform hover:scale-125 focus:outline-none focus-visible:ring-1 focus-visible:ring-merit-accent dark:border-white/[0.04]"
                        style={{ backgroundColor: `var(--heat-${level})` }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-end gap-1.5 text-[11px] text-merit-subtle">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((lvl) => (
          <span
            key={lvl}
            className="h-[10px] w-[10px] rounded-[2px] border border-black/[0.04] dark:border-white/[0.04]"
            style={{ backgroundColor: `var(--heat-${lvl})` }}
          />
        ))}
        <span>More</span>
      </div>

      {/* Compact monthly summary strip */}
      {monthlySummary.length > 0 && (
        <div className="border-t border-merit-border pt-3">
          <p className="mb-2 text-[11px] font-medium text-merit-subtle">Monthly summaries</p>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12">
            {monthlySummary.map((m) => (
              <div
                key={m.key}
                className="rounded border border-merit-border bg-merit-bg/60 px-2 py-1.5 text-center tabular-nums"
                title={`${m.key}: ${m.count} contributions`}
              >
                <p className="text-[10px] text-merit-subtle">{m.label}</p>
                <p className={`text-[11.5px] font-semibold ${m.count > 0 ? 'text-merit-text' : 'text-merit-subtle/60'}`}>
                  {m.count}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
