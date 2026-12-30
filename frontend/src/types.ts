export type TimeWindow = 7 | 30 | 90 | 365;

export interface ScoreFactor {
  key: 'commits' | 'consistency' | 'activeDays' | 'repositoryContributions' | 'pullRequests' | 'issues';
  label: string;
  rawValue: number;
  cohortMax: number;
  normalized: number;
  weight: number;
  percentage: number;
  weightedPoints: number;
}

export interface FormulaFactorMeta {
  key: ScoreFactor['key'];
  label: string;
  weight: number;
  percentage: number;
  description: string;
}

export interface RepositoryItem {
  name: string;
  fullName: string;
  description: string;
  url: string;
  language: string | null;
  stars: number;
  forks: number;
  pushedAt: string | null;
  isArchived: boolean;
}

export interface RecentRepoItem extends RepositoryItem {
  ownerName: string;
  ownerUsername: string;
  ownerAvatar: string | null;
}

export interface DailyActivityPoint {
  date: string;
  count: number;
  commits: number;
  pullRequests: number;
  issues: number;
}

export interface MonthlySeriesPoint {
  month: string;
  total: number;
  commits: number;
  pullRequests: number;
  issues: number;
  activeDays: number;
}

export interface CommitPeriodStat {
  commits: number;
  contributions: number;
  activeDays: number;
  startDate: string;
  endDate: string;
  yearBreakdown?: Record<string, number>;
}

export interface CommitPeriods {
  lifetime: CommitPeriodStat;
  last12Months: CommitPeriodStat;
  last90Days: CommitPeriodStat;
  last30Days: CommitPeriodStat;
  last7Days: CommitPeriodStat;
  timezone: string;
  dataSource: string;
  lastSynced: string | null;
}

export interface DeveloperRecord {
  id: string;
  displayName: string;
  username: string;
  rank: number;
  scoreRank: number;
  commitRank: number;
  previousRank: number | null;
  rankDelta: number | null;
  score: number;
  source: 'rest' | 'graphql';
  sourceLabel: string;
  commitDataSource?: 'calendar' | 'graphql' | 'events-fallback';
  windowStart?: string;
  windowEnd?: string;
  profile: {
    name: string;
    login: string;
    bio: string;
    avatarUrl: string;
    profileUrl: string;
    company: string | null;
    location: string | null;
    publicRepos: number;
    followers: number;
    following: number;
    createdAt: string;
  };
  metrics: {
    commits: number;
    totalContributions?: number;
    yearlyContributions?: number;
    yearlyActiveDays?: number;
    consistency: number;
    activeDays: number;
    repositoryContributions: number;
    pullRequests: number;
    mergedPullRequests?: number;
    issues: number;
  };
  streaks: {
    longest: number;
    current: number;
  };
  repoStats: {
    ownedCount: number;
    forkCount: number;
    recentlyActiveOwned: number;
    totalStars: number;
    totalForks: number;
    primaryLanguage: string | null;
    languages: Record<string, number>;
    topRepositories: RepositoryItem[];
    repositories?: RepositoryItem[];
  };
  breakdown: ScoreFactor[];
  dailyActivity: DailyActivityPoint[];
  yearlyCalendar?: DailyActivityPoint[];
  monthlyActivity?: MonthlySeriesPoint[];
  commitPeriods?: CommitPeriods;
  recentEventsCount: number;
  fetchedAt: string;
  warnings: string[];
}

export interface AggregateSeriesPoint {
  date: string;
  total: number;
  commits: number;
  pullRequests: number;
  issues: number;
  activeDevelopers: number;
}

export interface WeeklySeriesPoint {
  weekStart: string;
  weekEnd: string;
  total: number;
  commits: number;
  pullRequests: number;
  issues: number;
  activeDays: number;
}

export interface HistorySnapshot {
  timestamp: string;
  date: string;
  entries: Array<{
    username: string;
    displayName: string;
    rank: number;
    score: number;
    commits: number;
    consistency: number;
    activeDays: number;
    repositoryContributions: number;
    pullRequests: number;
    issues: number;
  }>;
}

export interface DashboardSummary {
  windowDays: number;
  registeredCount: number;
  topDeveloper: {
    displayName: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    score: number;
    commits: number;
    activeDays?: number;
  } | null;
  topCommitDeveloper?: {
    displayName: string;
    username: string;
    commits: number;
    yearlyContributions: number;
  } | null;
  totalCommits: number;
  totalContributions?: number;
  totalYearlyContributions?: number;
  totalPullRequests: number;
  totalMergedPullRequests?: number;
  totalIssues: number;
  totalActiveRepos: number;
  totalPublicRepos: number;
  totalStars: number;
  totalForks?: number;
  averageScore: number;
  averageConsistency: number;
  dailySeries: AggregateSeriesPoint[];
  weeklySeries: WeeklySeriesPoint[];
  monthlySeries?: MonthlySeriesPoint[];
  languages: Array<{ name: string; count: number }>;
  recentRepositories?: RecentRepoItem[];
  weights: Record<string, number>;
}

export interface LeaderboardPayload {
  lastSynced: string;
  dataMode: 'rest' | 'graphql';
  dataModeLabel: string;
  windowDays: number;
  activeWindowDays?: number;
  supportsTimeFilters?: boolean;
  freshCount: number;
  totalRegistered: number;
  partialFailure: boolean;
  errors: Array<{ username: string; message: string }>;
  rateLimit: {
    remaining: number;
    limit: number;
    resetAt: string | null;
  } | null;
  summary: DashboardSummary;
  developers: DeveloperRecord[];
  history: HistorySnapshot[];
  formula: FormulaFactorMeta[];
  syncMeta?: {
    skipped: boolean;
    reason?: string;
    freshCount?: number;
    errorCount?: number;
  };
}

export interface DeveloperDetailResponse {
  developer: DeveloperRecord;
  repositories: {
    items: RepositoryItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  rankHistory: Array<{
    timestamp: string;
    date: string;
    rank: number;
    score: number;
    commits: number;
  }>;
  lastSynced: string;
  dataMode: 'rest' | 'graphql';
  dataModeLabel: string;
  windowDays: number;
}

export type NavTab = 'overview' | 'leaderboard' | 'developers' | 'methodology';
export type SortField =
  | 'rank'
  | 'name'
  | 'commits'
  | 'activeDays'
  | 'repositories'
  | 'consistency'
  | 'pullRequests'
  | 'issues'
  | 'score';
