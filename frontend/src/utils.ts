import type { DeveloperRecord } from './types';

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-').map(Number);
  if (parts.length !== 2) return monthKey;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
}

export function formatMonthYear(monthKey: string): string {
  const parts = monthKey.split('-').map(Number);
  if (parts.length !== 2) return monthKey;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Not yet synced';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatNumber(n: number | null | undefined): string {
  return new Intl.NumberFormat('en-US').format(Number(n) || 0);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}

export function cleanBioText(bio: string | null | undefined): string {
  if (!bio) return '';
  return bio
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

// Restrained, muted language dots — zero neon colors
const LANGUAGE_DOTS: Record<string, string> = {
  TypeScript: '#4f6d9a',
  JavaScript: '#b89b44',
  Python: '#567594',
  Java: '#9c6e52',
  'C++': '#7a688d',
  C: '#6c7582',
  HTML: '#a56754',
  CSS: '#6a6f9c',
  Go: '#55838d',
  Rust: '#8d6454',
  Shell: '#5e7f6d',
  'Jupyter Notebook': '#a6764c',
  Kotlin: '#7c6b96',
  Dart: '#577c96',
  Vue: '#5c8273',
};

export function getLanguageColor(language: string | null | undefined): string {
  if (!language) return '#8c94a3';
  return LANGUAGE_DOTS[language] || '#737d90';
}

export function getRankStyle(rank: number): {
  label: string;
  badgeClass: string;
  ringClass: string;
} {
  if (rank === 1) {
    return {
      label: '1',
      badgeClass: 'bg-merit-gold-bg text-merit-gold border-merit-gold-border',
      ringClass: 'ring-1 ring-merit-gold-border',
    };
  }
  if (rank === 2) {
    return {
      label: '2',
      badgeClass: 'bg-merit-silver-bg text-merit-silver border-merit-silver-border',
      ringClass: 'ring-1 ring-merit-silver-border',
    };
  }
  if (rank === 3) {
    return {
      label: '3',
      badgeClass: 'bg-merit-bronze-bg text-merit-bronze border-merit-bronze-border',
      ringClass: 'ring-1 ring-merit-bronze-border',
    };
  }
  return {
    label: String(rank),
    badgeClass: 'bg-transparent text-merit-subtle border-transparent',
    ringClass: 'ring-1 ring-merit-border',
  };
}

export function exportLeaderboardCsv(developers: DeveloperRecord[]): void {
  const headers = [
    'Score Rank',
    'Commit Rank',
    'Developer',
    'GitHub Username',
    'MERITX Score',
    'Commits (Window)',
    'Total Contributions (Window)',
    'Contributions (12 Months)',
    'Consistency (%)',
    'Active Days',
    'Repositories',
    'Pull Requests',
    'Issues',
    'Public Repos',
    'Stars',
  ];

  const rows = developers.map((d) => [
    d.scoreRank ?? d.rank,
    d.commitRank ?? d.rank,
    `"${(d.displayName || '').replace(/"/g, '""')}"`,
    d.username,
    d.score,
    d.metrics.commits,
    d.metrics.totalContributions ?? d.metrics.commits,
    d.metrics.yearlyContributions ?? '',
    d.metrics.consistency,
    d.metrics.activeDays,
    d.metrics.repositoryContributions,
    d.metrics.pullRequests,
    d.metrics.issues,
    d.profile.publicRepos,
    d.repoStats.totalStars,
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `meritx-leaderboard-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
