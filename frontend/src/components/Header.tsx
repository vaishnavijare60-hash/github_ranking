import { useMemo, useState } from 'react';
import { Github, Moon, RefreshCw, Search, Sun } from 'lucide-react';
import { Logo } from './Logo';
import type { DeveloperRecord, NavTab } from '../types';
import type { VisitorIdentity } from '../visitor';
import { formatRelativeTime, formatTimestamp } from '../utils';

interface HeaderProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  lastSynced: string | null;
  isSyncing: boolean;
  onSync: () => void;
  developers?: DeveloperRecord[];
  onSelectDeveloper?: (username: string) => void;
  visitor?: VisitorIdentity;
  onEditVisitor?: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'developers', label: 'Developers' },
  { id: 'repositories', label: 'Repositories' },
  { id: 'compare', label: 'Compare' },
  { id: 'methodology', label: 'Insights' },
];

export function Header({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  lastSynced,
  isSyncing,
  onSync,
  developers = [],
  onSelectDeveloper,
  visitor,
  onEditVisitor,
}: HeaderProps) {
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return developers.filter(
      (d) =>
        d.displayName.toLowerCase().includes(q) ||
        d.username.toLowerCase().includes(q),
    );
  }, [query, developers]);

  return (
    <header className="sticky top-0 z-30 border-b border-merit-border bg-merit-bg backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1260px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6 lg:gap-9">
          <button
            type="button"
            onClick={() => onTabChange('overview')}
            className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-merit-accent"
            aria-label="MERITX Home"
          >
            <Logo />
          </button>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative px-3 py-2 text-[13px] font-medium transition-colors ${
                    active ? 'text-merit-text' : 'text-merit-tertiary hover:text-merit-text'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-merit-accent" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Quick developer search (matches reference header) */}
          <div className="relative hidden lg:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-merit-subtle" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search developers..."
              className="h-9 w-52 rounded-md border border-merit-border bg-merit-surface pl-8 pr-3 text-[12.5px] text-merit-text placeholder:text-merit-subtle focus:border-merit-accent focus:outline-none"
            />
            {searchFocused && query.trim() && (
              <div className="absolute right-0 top-10 z-50 w-64 overflow-hidden rounded-md border border-merit-border bg-merit-surface shadow-panel">
                {matches.length === 0 ? (
                  <p className="px-3 py-2.5 text-[12px] text-merit-subtle">No matching developer.</p>
                ) : (
                  matches.map((dev) => (
                    <button
                      key={dev.username}
                      type="button"
                      onClick={() => {
                        setQuery('');
                        onSelectDeveloper?.(dev.username);
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] transition-colors hover:bg-merit-hover"
                    >
                      <img
                        src={dev.profile.avatarUrl}
                        alt={dev.displayName}
                        className="h-6 w-6 shrink-0 rounded-full object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-merit-text">{dev.displayName}</p>
                        <p className="truncate font-mono text-[11px] text-merit-subtle">@{dev.username}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-merit-accent tabular-nums">
                        #{dev.scoreRank ?? dev.rank}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {lastSynced && (
            <span
              className="hidden whitespace-nowrap text-[11.5px] text-merit-subtle xl:inline tabular-nums"
              title={`Last synced: ${formatTimestamp(lastSynced)}`}
            >
              Synced {formatRelativeTime(lastSynced)}
            </span>
          )}

          {visitor && onEditVisitor && (
            <button
              type="button"
              onClick={onEditVisitor}
              title="Change your cursor name and color"
              className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-merit-border bg-merit-surface px-2.5 text-[12px] font-medium text-merit-text transition-colors hover:border-merit-accent/60 hover:bg-merit-hover sm:inline-flex"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: visitor.color }}
              />
              <span className="max-w-[90px] truncate">{visitor.name}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-merit-border bg-merit-surface px-2.5 text-[12.5px] font-medium text-merit-text transition-colors hover:border-merit-accent/60 hover:bg-merit-hover disabled:opacity-60"
            title="Refresh live data from GitHub"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-merit-accent ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isSyncing ? 'Syncing…' : 'Sync'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-merit-border bg-merit-surface text-merit-muted transition-colors hover:border-merit-yellow/60 hover:text-merit-yellow"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <a
            href="https://github.com/vaishnavijare60-hash/github_ranking"
            target="_blank"
            rel="noreferrer"
            className="hidden h-9 w-9 items-center justify-center rounded-md border border-merit-border bg-merit-surface text-merit-text transition-colors hover:border-merit-accent/60 hover:text-merit-accent sm:inline-flex"
            aria-label="MERITX GitHub repository"
            title="View repository on GitHub"
          >
            <Github className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        className="flex items-center justify-between gap-1 overflow-x-auto border-t border-merit-border px-3 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                active
                  ? 'bg-merit-accent-soft text-merit-accent'
                  : 'text-merit-muted hover:text-merit-text'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
