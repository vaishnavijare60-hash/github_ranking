import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GitFork,
  Search,
  Star,
} from 'lucide-react';
import { fetchRepositories } from '../api';
import type { RepositoryExplorerResponse } from '../types';
import { formatRelativeTime, getLanguageColor } from '../utils';

interface RepositoryExplorerProps {
  onSelectDeveloper: (username: string) => void;
}

export function RepositoryExplorer({ onSelectDeveloper }: RepositoryExplorerProps) {
  const [data, setData] = useState<RepositoryExplorerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [owner, setOwner] = useState('all');
  const [language, setLanguage] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'updated' | 'stars' | 'forks' | 'name'>('updated');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchRepositories({
      owner,
      language,
      search,
      sort,
      page,
      limit: 12,
    })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load repositories.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [owner, language, search, sort, page]);

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-merit-text">
            Repository explorer
          </h1>
          <p className="mt-1 text-[13.5px] text-merit-subtle">
            Browse, filter, and sort all owned non-fork public repositories across the six registered developers.
          </p>
        </div>
        {data && (
          <p className="text-[12px] text-merit-subtle tabular-nums">
            Showing {data.total} of {data.totalAll} repositories
          </p>
        )}
      </div>

      {/* Filters bar */}
      <div className="flex flex-col gap-2.5 rounded-lg border border-merit-border bg-merit-surface p-3.5 shadow-soft lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-merit-subtle" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, description…"
              className="h-8 w-52 rounded-md border border-merit-border bg-merit-bg pl-8 pr-2.5 text-[12.5px] text-merit-text placeholder:text-merit-subtle focus:border-merit-accent focus:outline-none sm:w-60"
            />
          </div>

          <select
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by developer"
            className="h-8 rounded-md border border-merit-border bg-merit-bg px-2.5 text-[12.5px] text-merit-text focus:border-merit-accent focus:outline-none"
          >
            <option value="all">All developers</option>
            {(data?.owners || []).map((o) => (
              <option key={o.username} value={o.username}>
                {o.displayName} (@{o.username})
              </option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by language"
            className="h-8 rounded-md border border-merit-border bg-merit-bg px-2.5 text-[12.5px] text-merit-text focus:border-merit-accent focus:outline-none"
          >
            <option value="all">All languages</option>
            {(data?.languages || []).map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-md border border-merit-border bg-merit-bg p-0.5 text-[12px]">
          {(
            [
              { id: 'updated', label: 'Updated' },
              { id: 'stars', label: 'Stars' },
              { id: 'forks', label: 'Forks' },
              { id: 'name', label: 'Name' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setSort(opt.id);
                setPage(1);
              }}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                sort === opt.id
                  ? 'bg-merit-surface text-merit-text shadow-soft'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-merit-border bg-merit-surface p-6 text-center text-[13px] text-merit-muted">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-lg border border-merit-border bg-merit-surface"
            />
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-merit-border bg-merit-surface p-10 text-center text-[13px] text-merit-subtle">
          No repositories match your current filters.
        </div>
      ) : (
        data && (
          <>
            <div className={`grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-70' : ''}`}>
              {data.items.map((repo) => (
                <article
                  key={repo.fullName}
                  className="flex flex-col justify-between rounded-lg border border-merit-border bg-merit-surface p-4 shadow-soft transition-colors hover:border-merit-border-strong"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-w-0 items-center gap-1.5 font-mono text-[13px] font-semibold text-merit-text hover:text-merit-accent"
                      >
                        <span className="truncate">{repo.name}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-50" />
                      </a>
                      {repo.isArchived && (
                        <span className="shrink-0 rounded border border-merit-border px-1.5 py-0.5 text-[10px] text-merit-subtle">
                          Archived
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectDeveloper(repo.ownerUsername)}
                      className="mt-1.5 inline-flex items-center gap-1.5 text-[11.5px] text-merit-muted hover:text-merit-accent"
                    >
                      {repo.ownerAvatar && (
                        <img
                          src={repo.ownerAvatar}
                          alt={repo.ownerName}
                          className="h-4 w-4 shrink-0 rounded-full object-cover"
                        />
                      )}
                      <span>{repo.ownerName}</span>
                      <span className="font-mono text-merit-subtle">@{repo.ownerUsername}</span>
                    </button>

                    <p className="mt-2 line-clamp-2 min-h-[34px] text-[12.5px] leading-relaxed text-merit-subtle">
                      {repo.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-merit-border pt-2.5 text-[11.5px] text-merit-muted tabular-nums">
                    <div className="flex items-center gap-3">
                      {repo.language && (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: getLanguageColor(repo.language) }}
                          />
                          {repo.language}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3" />
                        {repo.stars}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GitFork className="h-3 w-3" />
                        {repo.forks}
                      </span>
                    </div>
                    <span className="text-merit-subtle">{formatRelativeTime(repo.pushedAt)}</span>
                  </div>
                </article>
              ))}
            </div>

            {data.totalPages > 1 && (
              <div className="flex items-center justify-between rounded-lg border border-merit-border bg-merit-surface px-4 py-2.5 text-[12px] text-merit-subtle shadow-soft">
                <span className="tabular-nums">
                  Page {data.page} of {data.totalPages} ({data.total} repositories)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={data.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-merit-border bg-merit-bg px-2.5 font-medium text-merit-text hover:bg-merit-hover disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={data.page >= data.totalPages}
                    onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-merit-border bg-merit-bg px-2.5 font-medium text-merit-text hover:bg-merit-hover disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )
      )}
    </section>
  );
}
