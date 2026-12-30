import { memo, type ReactNode } from 'react';
import { Activity, Award, CalendarCheck } from 'lucide-react';
import type { DashboardSummary } from '../types';
import { formatNumber } from '../utils';

interface OverviewHighlightsProps {
  summary: DashboardSummary;
  onSelectDeveloper: (username: string) => void;
}

export const OverviewHighlights = memo(function OverviewHighlights({
  summary,
  onSelectDeveloper,
}: OverviewHighlightsProps) {
  const top = summary.topDeveloper;
  const consistent = summary.mostConsistentDeveloper;
  const active = summary.mostActiveDeveloper;

  if (!top && !consistent && !active) return null;

  const cards = [
    top && {
      key: 'top',
      label: 'Top developer',
      name: top.displayName,
      username: top.username,
      avatar: top.avatarUrl,
      stat: `${top.score.toFixed(1)} pts · ${formatNumber(top.commits)} commits`,
      icon: <Award className="h-3.5 w-3.5 text-merit-gold" />,
      ring: 'ring-1 ring-merit-gold-border',
    },
    consistent && {
      key: 'consistent',
      label: 'Most consistent',
      name: consistent.displayName,
      username: consistent.username,
      avatar: consistent.avatarUrl,
      stat: `${consistent.consistency.toFixed(1)}% · ${consistent.longestStreak}d streak`,
      icon: <Activity className="h-3.5 w-3.5 text-merit-accent" />,
      ring: 'ring-1 ring-merit-border',
    },
    active && {
      key: 'active',
      label: 'Most active',
      name: active.displayName,
      username: active.username,
      avatar: active.avatarUrl,
      stat: `${active.activeDays} active days · ${formatNumber(active.commits)} commits`,
      icon: <CalendarCheck className="h-3.5 w-3.5 text-merit-slate" />,
      ring: 'ring-1 ring-merit-border',
    },
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    name: string;
    username: string;
    avatar: string | null;
    stat: string;
    icon: ReactNode;
    ring: string;
  }>;

  return (
    <section
      className="grid grid-cols-1 gap-3 md:grid-cols-3"
      aria-label="Developer spotlight highlights"
    >
      {cards.map((card) => (
        <button
          key={card.key}
          type="button"
          onClick={() => onSelectDeveloper(card.username)}
          className="group flex items-center justify-between gap-3 rounded-lg border border-merit-border bg-merit-surface px-4 py-3 text-left shadow-soft transition-colors hover:border-merit-border-strong"
        >
          <div className="flex min-w-0 items-center gap-3">
            {card.avatar ? (
              <img
                src={card.avatar}
                alt={card.name}
                className={`h-8 w-8 shrink-0 rounded-full object-cover ${card.ring}`}
              />
            ) : (
              <div className="h-8 w-8 shrink-0 rounded-full bg-merit-elevated" />
            )}
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-merit-subtle">
                {card.icon}
                {card.label}
              </p>
              <p className="truncate text-[13.5px] font-semibold text-merit-text group-hover:text-merit-accent">
                {card.name}{' '}
                <span className="font-mono text-[11.5px] font-normal text-merit-subtle">
                  @{card.username}
                </span>
              </p>
            </div>
          </div>
          <span className="shrink-0 text-right text-[11.5px] font-medium text-merit-muted tabular-nums">
            {card.stat}
          </span>
        </button>
      ))}
    </section>
  );
});
