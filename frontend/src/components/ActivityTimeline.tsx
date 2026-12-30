import { memo } from 'react';
import {
  AlertCircle,
  ExternalLink,
  FolderGit2,
  GitCommitHorizontal,
  GitPullRequest,
  MessageSquareWarning,
} from 'lucide-react';
import type { ActivityEventItem } from '../types';
import { formatRelativeTime } from '../utils';

interface ActivityTimelineProps {
  events: ActivityEventItem[];
  title?: string;
  subtitle?: string;
  showDeveloper?: boolean;
  onSelectDeveloper?: (username: string) => void;
  emptyNote?: string;
  maxItems?: number;
}

function getEventIcon(type: ActivityEventItem['type']) {
  switch (type) {
    case 'commit':
      return <GitCommitHorizontal className="h-3.5 w-3.5 text-merit-accent" />;
    case 'pr':
      return <GitPullRequest className="h-3.5 w-3.5 text-merit-gold" />;
    case 'issue':
      return <MessageSquareWarning className="h-3.5 w-3.5 text-merit-bronze" />;
    default:
      return <FolderGit2 className="h-3.5 w-3.5 text-merit-slate" />;
  }
}

export const ActivityTimeline = memo(function ActivityTimeline({
  events,
  title = 'Activity timeline',
  subtitle = 'Recent public GitHub events (commits, pull requests, issues, and repository actions).',
  showDeveloper = false,
  onSelectDeveloper,
  emptyNote = 'No recent public GitHub events were returned by the REST Events API. GitHub caps public events to recent activity and hides private repository events without a token.',
  maxItems = 10,
}: ActivityTimelineProps) {
  const visible = events.slice(0, maxItems);

  return (
    <section
      className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft"
      aria-label={title}
    >
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-merit-text">{title}</h2>
          <p className="mt-0.5 text-[12.5px] text-merit-subtle">{subtitle}</p>
        </div>
        <span className="text-[11.5px] text-merit-subtle tabular-nums">
          {visible.length} event{visible.length === 1 ? '' : 's'} shown
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="flex items-start gap-2.5 rounded-md border border-dashed border-merit-border bg-merit-bg/60 px-4 py-4 text-[12.5px] leading-relaxed text-merit-muted">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-merit-slate" />
          <p>{emptyNote}</p>
        </div>
      ) : (
        <ol className="divide-y divide-merit-border rounded-md border border-merit-border">
          {visible.map((ev) => (
            <li
              key={ev.id}
              className="flex items-start justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-merit-hover"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-merit-border bg-merit-bg">
                  {getEventIcon(ev.type)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px]">
                    {showDeveloper && ev.developerName && (
                      <button
                        type="button"
                        onClick={() => ev.developerUsername && onSelectDeveloper?.(ev.developerUsername)}
                        className="inline-flex items-center gap-1.5 font-medium text-merit-text hover:text-merit-accent"
                      >
                        {ev.developerAvatar && (
                          <img
                            src={ev.developerAvatar}
                            alt={ev.developerName}
                            className="h-4 w-4 shrink-0 rounded-full object-cover"
                          />
                        )}
                        {ev.developerName}
                      </button>
                    )}
                    <span className="truncate text-merit-muted">{ev.title}</span>
                  </div>
                  {ev.repoName && (
                    <a
                      href={ev.repoUrl || `https://github.com/${ev.repoName}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11.5px] text-merit-accent hover:underline"
                    >
                      {ev.repoName}
                      <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                    </a>
                  )}
                </div>
              </div>
              <span
                className="shrink-0 text-[11px] text-merit-subtle tabular-nums"
                title={new Date(ev.createdAt).toLocaleString()}
              >
                {formatRelativeTime(ev.createdAt)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
});
