import { ArrowUpRight, ExternalLink, FolderGit2, GitCommitHorizontal } from 'lucide-react';
import type { DeveloperRecord } from '../types';
import { cleanBioText, getLanguageColor, getRankStyle, pluralize } from '../utils';

interface DevelopersGridProps {
  developers: DeveloperRecord[];
  onSelectDeveloper: (dev: DeveloperRecord) => void;
}

export function DevelopersGrid({ developers, onSelectDeveloper }: DevelopersGridProps) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-merit-text">
          Registered developers
        </h2>
        <p className="mt-0.5 text-[13px] text-merit-subtle">
          Six tracked GitHub profiles synchronized directly from GitHub APIs.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {developers.map((dev) => {
          const rankStyle = getRankStyle(dev.rank);
          return (
            <div
              key={dev.username}
              className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft transition-colors hover:border-merit-border-strong"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={dev.profile.avatarUrl}
                      alt={dev.displayName}
                      className={`h-11 w-11 shrink-0 rounded-full object-cover ${rankStyle.ringClass}`}
                    />
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-semibold text-merit-text">
                        {dev.displayName}
                      </h3>
                      <a
                        href={dev.profile.profileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[12px] text-merit-muted hover:text-merit-accent hover:underline"
                      >
                        @{dev.username}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                  <span
                    className={`inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[11.5px] font-semibold tabular-nums ${rankStyle.badgeClass}`}
                  >
                    #{dev.rank}
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 min-h-[34px] text-[12.5px] leading-relaxed text-merit-subtle">
                  {cleanBioText(dev.profile.bio) || 'No GitHub bio provided.'}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-md border border-merit-border bg-merit-bg/60 p-3 text-center">
                  <div>
                    <p className="text-[11px] text-merit-subtle">Score</p>
                    <p className="mt-0.5 text-[15px] font-semibold text-merit-text tabular-nums">
                      {dev.score.toFixed(1)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-merit-subtle">Commits</p>
                    <p className="mt-0.5 text-[15px] font-semibold text-merit-text tabular-nums">
                      {dev.metrics.commits}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-merit-subtle">Consistency</p>
                    <p className="mt-0.5 text-[15px] font-semibold text-merit-text tabular-nums">
                      {dev.metrics.consistency.toFixed(0)}%
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-merit-muted">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <FolderGit2 className="h-3.5 w-3.5 text-merit-slate" />
                    {pluralize(dev.profile.publicRepos, 'public repo')}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <GitCommitHorizontal className="h-3.5 w-3.5 text-merit-slate" />
                    {pluralize(dev.metrics.activeDays, 'active day')}
                  </span>
                  {dev.repoStats.primaryLanguage && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: getLanguageColor(dev.repoStats.primaryLanguage) }}
                      />
                      {dev.repoStats.primaryLanguage}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectDeveloper(dev)}
                className="mt-4 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-merit-border bg-merit-surface text-[12.5px] font-medium text-merit-text transition-colors hover:bg-merit-hover hover:text-merit-accent"
              >
                Inspect score breakdown
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
