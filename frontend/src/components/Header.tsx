import { Moon, RefreshCw, Sun } from 'lucide-react';
import { Logo } from './Logo';
import type { NavTab } from '../types';
import { formatRelativeTime, formatTimestamp } from '../utils';

interface HeaderProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  lastSynced: string | null;
  isSyncing: boolean;
  onSync: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'developers', label: 'Developers' },
  { id: 'repositories', label: 'Repositories' },
  { id: 'compare', label: 'Compare' },
  { id: 'methodology', label: 'Methodology' },
];

export function Header({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  lastSynced,
  isSyncing,
  onSync,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-merit-border bg-merit-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1220px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6 lg:gap-8">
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
                  className={`relative rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-merit-elevated text-merit-text'
                      : 'text-merit-muted hover:bg-merit-hover hover:text-merit-text'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {lastSynced && (
            <div
              className="hidden items-center gap-1.5 text-[12px] text-merit-subtle sm:flex"
              title={`Last synced: ${formatTimestamp(lastSynced)}`}
            >
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-merit-accent" aria-hidden="true" />
              <span className="tabular-nums">Synced {formatRelativeTime(lastSynced)}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-merit-border bg-merit-surface px-2.5 text-[12.5px] font-medium text-merit-text shadow-soft transition-colors hover:bg-merit-hover disabled:cursor-not-allowed disabled:opacity-60"
            title="Refresh live statistics from GitHub"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-merit-muted ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isSyncing ? 'Syncing…' : 'Sync'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-merit-border bg-merit-surface text-merit-muted shadow-soft transition-colors hover:bg-merit-hover hover:text-merit-text"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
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
              className={`shrink-0 rounded-md px-2 py-1 text-[12px] font-medium transition-colors ${
                active
                  ? 'bg-merit-elevated text-merit-text'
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
