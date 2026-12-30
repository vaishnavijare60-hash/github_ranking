import { SCORING_WEIGHTS, SCORING_METADATA } from './config.js';

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round((Number(value) || 0) * factor) / factor;
}

/**
 * Generates an array of ISO date keys (YYYY-MM-DD) for the trailing `windowDays` days ending on `endDate`.
 */
export function getWindowDates(windowDays = 90, endDate = new Date()) {
  const dates = [];
  const end = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate()));
  for (let i = windowDays - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

/**
 * Aggregates a daily activity array into calendar-month buckets (YYYY-MM).
 */
export function buildMonthlySeries(dailySeries = []) {
  const byMonth = new Map();
  for (const day of dailySeries) {
    if (!day?.date) continue;
    const key = day.date.slice(0, 7);
    const prev = byMonth.get(key) || {
      month: key,
      total: 0,
      commits: 0,
      pullRequests: 0,
      issues: 0,
      activeDays: 0,
    };
    const count = Number(day.count) || 0;
    prev.total += count;
    prev.commits += Number(day.commits ?? count) || 0;
    prev.pullRequests += Number(day.pullRequests) || 0;
    prev.issues += Number(day.issues) || 0;
    if (count > 0) prev.activeDays += 1;
    byMonth.set(key, prev);
  }
  return Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
}

/**
 * Computes longest and current consecutive active-day streaks from an ordered daily activity array.
 */
export function computeStreaks(dailySeries) {
  let longest = 0;
  let running = 0;

  for (const day of dailySeries) {
    if ((Number(day.count) || 0) > 0) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  let current = 0;
  for (let i = dailySeries.length - 1; i >= 0; i--) {
    if ((Number(dailySeries[i].count) || 0) > 0) {
      current += 1;
    } else if (i === dailySeries.length - 1) {
      continue;
    } else {
      break;
    }
  }

  return { longest, current };
}

/**
 * Calculates a 0–100 contribution consistency index from the daily activity series:
 * - 50% active-week coverage (how many weeks in the window had activity)
 * - 30% cadence evenness (penalizes sporadic all-in-one-day bursts)
 * - 20% longest streak resilience relative to the window
 */
export function computeConsistency(dailySeries) {
  if (!Array.isArray(dailySeries) || dailySeries.length === 0) {
    return 0;
  }

  const totalActivity = dailySeries.reduce((sum, d) => sum + (Number(d.count) || 0), 0);
  if (totalActivity === 0) {
    return 0;
  }

  const weeks = [];
  for (let i = 0; i < dailySeries.length; i += 7) {
    const slice = dailySeries.slice(i, i + 7);
    const weekTotal = slice.reduce((sum, d) => sum + (Number(d.count) || 0), 0);
    weeks.push(weekTotal);
  }

  const activeWeeks = weeks.filter((w) => w > 0).length;
  const activeWeekRatio = weeks.length > 0 ? activeWeeks / weeks.length : 0;

  const mean = totalActivity / weeks.length;
  const variance = weeks.reduce((sum, w) => sum + (w - mean) ** 2, 0) / weeks.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 99;
  const evenness = 1 / (1 + cv * 0.65);

  const { longest } = computeStreaks(dailySeries);
  const streakTarget = Math.min(21, Math.max(5, Math.round(dailySeries.length / 6)));
  const streakScore = Math.min(1, longest / streakTarget);

  const raw = (activeWeekRatio * 0.5 + evenness * 0.3 + streakScore * 0.2) * 100;
  return round(Math.max(0, Math.min(100, raw)), 1);
}

function normalize(value, maxValue) {
  if (!maxValue || maxValue <= 0 || !value || value <= 0) {
    return 0;
  }
  return Math.min(100, (value / maxValue) * 100);
}

export function compareByScore(a, b) {
  if (b.score !== a.score) return b.score - a.score;
  if (b.metrics.commits !== a.metrics.commits) return b.metrics.commits - a.metrics.commits;
  if (b.metrics.consistency !== a.metrics.consistency) return b.metrics.consistency - a.metrics.consistency;
  if (b.metrics.activeDays !== a.metrics.activeDays) return b.metrics.activeDays - a.metrics.activeDays;
  if (b.metrics.repositoryContributions !== a.metrics.repositoryContributions) {
    return b.metrics.repositoryContributions - a.metrics.repositoryContributions;
  }
  return a.username.localeCompare(b.username);
}

export function compareByCommits(a, b) {
  if (b.metrics.commits !== a.metrics.commits) return b.metrics.commits - a.metrics.commits;
  if (b.metrics.activeDays !== a.metrics.activeDays) return b.metrics.activeDays - a.metrics.activeDays;
  if (b.score !== a.score) return b.score - a.score;
  return a.username.localeCompare(b.username);
}

/**
 * Slices a cached developer record to any requested time window (7, 30, 90, 365 days)
 * using the persisted full daily calendar — zero extra GitHub API requests.
 */
export function sliceDeveloperToWindow(dev, windowDays) {
  const calendar =
    Array.isArray(dev.yearlyCalendar) && dev.yearlyCalendar.length > 0
      ? dev.yearlyCalendar
      : Array.isArray(dev.dailyActivity)
        ? dev.dailyActivity
        : [];

  if (calendar.length === 0) {
    return dev;
  }

  const endDateStr = calendar[calendar.length - 1].date;
  const endDate = new Date(`${endDateStr}T00:00:00.000Z`);
  const windowDates = getWindowDates(windowDays, endDate);
  const byDate = new Map(calendar.map((d) => [d.date, d]));

  const dailyActivity = windowDates.map((date) => {
    const existing = byDate.get(date);
    return {
      date,
      count: Number(existing?.count) || 0,
      commits: Number(existing?.commits ?? existing?.count) || 0,
      pullRequests: Number(existing?.pullRequests) || 0,
      issues: Number(existing?.issues) || 0,
    };
  });

  const totalContributions = dailyActivity.reduce((s, d) => s + d.count, 0);
  const activeDays = dailyActivity.filter((d) => d.count > 0).length;
  const consistency = computeConsistency(dailyActivity);

  // Repositories pushed within the requested window
  const cutoffMs = new Date(`${windowDates[0]}T00:00:00.000Z`).getTime();
  const repoList = dev.repoStats?.repositories || dev.repoStats?.topRepositories || [];
  const activeInWindow = repoList.filter(
    (r) => r.pushedAt && new Date(r.pushedAt).getTime() >= cutoffMs,
  ).length;

  // Keep PR/issue counts proportional only when slicing smaller than the original fetched window;
  // for the base 90d window keep exact fetched totals.
  const isBaseWindow = windowDays === (dev.baseWindowDays || 90);
  const basePRs = Number(dev.metrics?.pullRequests) || 0;
  const baseIssues = Number(dev.metrics?.issues) || 0;
  const baseMergedPRs = Number(dev.metrics?.mergedPullRequests) || 0;

  let pullRequests = basePRs;
  let mergedPullRequests = baseMergedPRs;
  let issues = baseIssues;

  if (!isBaseWindow) {
    const eventPRsInWindow = dailyActivity.reduce((s, d) => s + d.pullRequests, 0);
    const eventIssuesInWindow = dailyActivity.reduce((s, d) => s + d.issues, 0);
    if (windowDays < (dev.baseWindowDays || 90)) {
      pullRequests = Math.min(basePRs, Math.max(eventPRsInWindow, 0));
      mergedPullRequests = Math.min(baseMergedPRs, pullRequests);
      issues = Math.min(baseIssues, Math.max(eventIssuesInWindow, 0));
    }
  }

  const commits = isBaseWindow
    ? Math.max(0, Number(dev.metrics?.commits) || Math.max(0, totalContributions - pullRequests - issues))
    : Math.max(0, totalContributions - pullRequests - issues);

  const repositoryContributions = isBaseWindow
    ? Math.max(0, Number(dev.metrics?.repositoryContributions) || 0)
    : Math.max(activeInWindow, windowDays >= 365 ? dev.repoStats?.ownedCount || 0 : activeInWindow);

  return {
    ...dev,
    dailyActivity,
    windowStart: windowDates[0],
    windowEnd: windowDates[windowDates.length - 1],
    metrics: {
      ...dev.metrics,
      commits,
      totalContributions,
      activeDays,
      consistency,
      repositoryContributions,
      pullRequests,
      mergedPullRequests,
      issues,
    },
  };
}

/**
 * Computes clearly labelled commit & contribution period totals for a single developer:
 * Lifetime, Last 12 Months (365d), Last 90 Days, Last 30 Days, and Last 7 Days.
 */
export function buildCommitPeriods(dev) {
  const calendar =
    Array.isArray(dev.yearlyCalendar) && dev.yearlyCalendar.length > 0
      ? dev.yearlyCalendar
      : Array.isArray(dev.dailyActivity)
        ? dev.dailyActivity
        : [];

  const endDateStr = calendar.length > 0
    ? calendar[calendar.length - 1].date
    : new Date().toISOString().slice(0, 10);
  const endDate = new Date(`${endDateStr}T00:00:00.000Z`);

  const summarizeWindow = (days) => {
    const windowDates = getWindowDates(days, endDate);
    const byDate = new Map(calendar.map((d) => [d.date, d]));
    const slice = windowDates.map((date) => byDate.get(date) || { date, count: 0, commits: 0, pullRequests: 0, issues: 0 });
    const contributions = slice.reduce((s, d) => s + (Number(d.count) || 0), 0);
    const activeDays = slice.filter((d) => (Number(d.count) || 0) > 0).length;

    const eventPRs = slice.reduce((s, d) => s + (Number(d.pullRequests) || 0), 0);
    const eventIssues = slice.reduce((s, d) => s + (Number(d.issues) || 0), 0);
    const basePRs = Number(dev.metrics?.pullRequests) || 0;
    const baseIssues = Number(dev.metrics?.issues) || 0;

    const commits =
      days === (dev.baseWindowDays || 90)
        ? Math.max(0, contributions - basePRs - baseIssues)
        : days < (dev.baseWindowDays || 90)
          ? Math.max(0, contributions - Math.min(basePRs, eventPRs) - Math.min(baseIssues, eventIssues))
          : Math.max(0, contributions - basePRs - baseIssues);

    return {
      commits,
      contributions,
      activeDays,
      startDate: windowDates[0],
      endDate: windowDates[windowDates.length - 1],
    };
  };

  const basePRs = Number(dev.metrics?.pullRequests) || 0;
  const baseIssues = Number(dev.metrics?.issues) || 0;
  const lc = dev.lifetimeCalendar;
  const last12m = summarizeWindow(365);

  const lifetimeContributions = lc?.totalContributions
    ? Math.max(lc.totalContributions, last12m.contributions)
    : Number(dev.metrics?.yearlyContributions) || last12m.contributions;

  const lifetimeActiveDays = lc?.activeDays
    ? Math.max(lc.activeDays, last12m.activeDays)
    : Number(dev.metrics?.yearlyActiveDays) || last12m.activeDays;

  return {
    lifetime: {
      commits: Math.max(0, lifetimeContributions - basePRs - baseIssues),
      contributions: lifetimeContributions,
      activeDays: lifetimeActiveDays,
      startDate: lc?.startDate || dev.profile?.createdAt?.slice(0, 10) || last12m.startDate,
      endDate: lc?.endDate || endDateStr,
      yearBreakdown: lc?.yearBreakdown || {},
    },
    last12Months: last12m,
    last90Days: summarizeWindow(90),
    last30Days: summarizeWindow(30),
    last7Days: summarizeWindow(7),
    timezone: 'UTC',
    dataSource: dev.sourceLabel || 'GitHub Contribution Calendar + REST API',
    lastSynced: dev.fetchedAt || null,
  };
}

/**
 * Scores, ranks, and compares a list of raw developer records.
 * Exact MERITX weights:
 * Commits 30%, Consistency 25%, Active days 15%, Repository contributions 15%, PRs 10%, Issues 5%.
 */
export function rankDevelopers(rawDevelopers, previousRanksByUsername = {}) {
  const enriched = rawDevelopers.map((dev) => {
    const daily = Array.isArray(dev.dailyActivity) ? dev.dailyActivity : [];
    const streaks = computeStreaks(daily);
    const computedConsistency =
      typeof dev.metrics?.consistency === 'number' && dev.metrics.consistency > 0
        ? dev.metrics.consistency
        : computeConsistency(daily);

    const metrics = {
      commits: Math.max(0, Number(dev.metrics?.commits) || 0),
      totalContributions: Math.max(
        0,
        Number(dev.metrics?.totalContributions ?? dev.metrics?.commits) || 0,
      ),
      yearlyContributions: Math.max(0, Number(dev.metrics?.yearlyContributions) || 0),
      yearlyActiveDays: Math.max(0, Number(dev.metrics?.yearlyActiveDays) || 0),
      consistency: round(Math.max(0, Math.min(100, computedConsistency)), 1),
      activeDays: Math.max(0, Number(dev.metrics?.activeDays) || 0),
      repositoryContributions: Math.max(0, Number(dev.metrics?.repositoryContributions) || 0),
      pullRequests: Math.max(0, Number(dev.metrics?.pullRequests) || 0),
      mergedPullRequests: Math.max(0, Number(dev.metrics?.mergedPullRequests) || 0),
      issues: Math.max(0, Number(dev.metrics?.issues) || 0),
    };

    const monthlyActivity = buildMonthlySeries(
      Array.isArray(dev.yearlyCalendar) && dev.yearlyCalendar.length > 0
        ? dev.yearlyCalendar
        : daily,
    );

    const commitPeriods = buildCommitPeriods({ ...dev, metrics });

    return {
      ...dev,
      metrics,
      streaks,
      monthlyActivity,
      commitPeriods,
    };
  });

  const cohortMax = {
    commits: Math.max(0, ...enriched.map((d) => d.metrics.commits)),
    consistency: Math.max(0, ...enriched.map((d) => d.metrics.consistency)),
    activeDays: Math.max(0, ...enriched.map((d) => d.metrics.activeDays)),
    repositoryContributions: Math.max(0, ...enriched.map((d) => d.metrics.repositoryContributions)),
    pullRequests: Math.max(0, ...enriched.map((d) => d.metrics.pullRequests)),
    issues: Math.max(0, ...enriched.map((d) => d.metrics.issues)),
  };

  const scored = enriched.map((dev) => {
    const breakdown = SCORING_METADATA.map((factor) => {
      const rawValue = dev.metrics[factor.key];
      const normalized =
        factor.key === 'consistency'
          ? round(rawValue, 1)
          : round(normalize(rawValue, cohortMax[factor.key]), 1);
      const weightedPoints = round(normalized * factor.weight, 2);

      return {
        key: factor.key,
        label: factor.label,
        rawValue,
        cohortMax: factor.key === 'consistency' ? 100 : cohortMax[factor.key],
        normalized,
        weight: factor.weight,
        percentage: factor.percentage,
        weightedPoints,
      };
    });

    const totalScore = round(
      breakdown.reduce((sum, item) => sum + item.normalized * item.weight, 0),
      1,
    );

    return {
      ...dev,
      score: totalScore,
      breakdown,
    };
  });

  const commitOrdered = [...scored].sort(compareByCommits);
  const commitRankByUser = new Map(
    commitOrdered.map((dev, idx) => [dev.username.toLowerCase(), idx + 1]),
  );

  scored.sort(compareByScore);

  return scored.map((dev, index) => {
    const rank = index + 1;
    const commitRank = commitRankByUser.get(dev.username.toLowerCase()) || rank;
    const prevRank = previousRanksByUsername[dev.username.toLowerCase()];
    const rankDelta = typeof prevRank === 'number' ? prevRank - rank : null;
    return {
      ...dev,
      rank,
      scoreRank: rank,
      commitRank,
      previousRank: typeof prevRank === 'number' ? prevRank : null,
      rankDelta,
    };
  });
}

/**
 * Builds summary KPIs, monthly/weekly/daily time-series charts, language distribution,
 * and recently active repository feed from ranked developers.
 */
export function buildDashboardAggregates(developers, windowDays = 90) {
  const count = developers.length;
  const totalCommits = developers.reduce((s, d) => s + d.metrics.commits, 0);
  const totalContributions = developers.reduce(
    (s, d) => s + (d.metrics.totalContributions || d.metrics.commits),
    0,
  );
  const totalYearlyContributions = developers.reduce(
    (s, d) => s + (d.metrics.yearlyContributions || 0),
    0,
  );
  const totalPullRequests = developers.reduce((s, d) => s + d.metrics.pullRequests, 0);
  const totalMergedPullRequests = developers.reduce(
    (s, d) => s + (d.metrics.mergedPullRequests || 0),
    0,
  );
  const totalIssues = developers.reduce((s, d) => s + d.metrics.issues, 0);
  const totalActiveRepos = developers.reduce((s, d) => s + d.metrics.repositoryContributions, 0);
  const totalPublicRepos = developers.reduce((s, d) => s + (d.profile?.publicRepos || 0), 0);
  const totalStars = developers.reduce((s, d) => s + (d.repoStats?.totalStars || 0), 0);
  const totalForks = developers.reduce((s, d) => s + (d.repoStats?.totalForks || 0), 0);
  const averageScore = count > 0 ? round(developers.reduce((s, d) => s + d.score, 0) / count, 1) : 0;
  const averageConsistency =
    count > 0 ? round(developers.reduce((s, d) => s + d.metrics.consistency, 0) / count, 1) : 0;

  const byScore = [...developers].sort(compareByScore);
  const byCommits = [...developers].sort(compareByCommits);

  const topDeveloper = byScore[0]
    ? {
        displayName: byScore[0].displayName,
        name: byScore[0].profile?.name || byScore[0].displayName,
        username: byScore[0].username,
        avatarUrl: byScore[0].profile?.avatarUrl || null,
        score: byScore[0].score,
        commits: byScore[0].metrics.commits,
        activeDays: byScore[0].metrics.activeDays,
      }
    : null;

  const topCommitDeveloper = byCommits[0]
    ? {
        displayName: byCommits[0].displayName,
        username: byCommits[0].username,
        commits: byCommits[0].metrics.commits,
        yearlyContributions: byCommits[0].metrics.yearlyContributions || 0,
      }
    : null;

  const byConsistency = [...developers].sort(
    (a, b) => b.metrics.consistency - a.metrics.consistency || b.score - a.score,
  );
  const mostConsistentDeveloper = byConsistency[0]
    ? {
        displayName: byConsistency[0].displayName,
        username: byConsistency[0].username,
        avatarUrl: byConsistency[0].profile?.avatarUrl || null,
        consistency: byConsistency[0].metrics.consistency,
        longestStreak: byConsistency[0].streaks?.longest || 0,
      }
    : null;

  const byActiveDays = [...developers].sort(
    (a, b) => b.metrics.activeDays - a.metrics.activeDays || b.metrics.commits - a.metrics.commits,
  );
  const mostActiveDeveloper = byActiveDays[0]
    ? {
        displayName: byActiveDays[0].displayName,
        username: byActiveDays[0].username,
        avatarUrl: byActiveDays[0].profile?.avatarUrl || null,
        activeDays: byActiveDays[0].metrics.activeDays,
        commits: byActiveDays[0].metrics.commits,
      }
    : null;

  // Combined recent public GitHub activity timeline across all developers
  const recentActivity = developers
    .flatMap((dev) =>
      (dev.recentActivity || []).map((ev) => ({
        ...ev,
        developerName: dev.displayName,
        developerUsername: dev.username,
        developerAvatar: dev.profile?.avatarUrl || null,
      })),
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 15);

  // Daily cohort series
  const byDate = new Map();
  for (const dev of developers) {
    for (const day of dev.dailyActivity || []) {
      const prev = byDate.get(day.date) || {
        date: day.date,
        total: 0,
        commits: 0,
        pullRequests: 0,
        issues: 0,
        activeDevelopers: 0,
      };
      const dayTotal = Number(day.count) || 0;
      prev.total += dayTotal;
      prev.commits += Number(day.commits) || 0;
      prev.pullRequests += Number(day.pullRequests) || 0;
      prev.issues += Number(day.issues) || 0;
      if (dayTotal > 0) prev.activeDevelopers += 1;
      byDate.set(day.date, prev);
    }
  }
  const dailySeries = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));

  // Weekly series
  const weeklySeries = [];
  for (let i = 0; i < dailySeries.length; i += 7) {
    const chunk = dailySeries.slice(i, i + 7);
    if (chunk.length === 0) continue;
    weeklySeries.push({
      weekStart: chunk[0].date,
      weekEnd: chunk[chunk.length - 1].date,
      total: chunk.reduce((s, d) => s + d.total, 0),
      commits: chunk.reduce((s, d) => s + d.commits, 0),
      pullRequests: chunk.reduce((s, d) => s + d.pullRequests, 0),
      issues: chunk.reduce((s, d) => s + d.issues, 0),
      activeDays: chunk.filter((d) => d.total > 0).length,
    });
  }

  // Monthly cohort series (always full year when yearlyCalendar is available!)
  const monthByKey = new Map();
  for (const dev of developers) {
    const source =
      Array.isArray(dev.yearlyCalendar) && dev.yearlyCalendar.length > 0
        ? dev.yearlyCalendar
        : dev.dailyActivity || [];
    for (const day of source) {
      const key = day.date.slice(0, 7);
      const prev = monthByKey.get(key) || {
        month: key,
        total: 0,
        commits: 0,
        pullRequests: 0,
        issues: 0,
        activeDays: 0,
      };
      const countVal = Number(day.count) || 0;
      prev.total += countVal;
      prev.commits += Number(day.commits ?? countVal) || 0;
      prev.pullRequests += Number(day.pullRequests) || 0;
      prev.issues += Number(day.issues) || 0;
      if (countVal > 0) prev.activeDays += 1;
      monthByKey.set(key, prev);
    }
  }
  const monthlySeries = Array.from(monthByKey.values()).sort((a, b) => a.month.localeCompare(b.month));

  // Language distribution across owned non-fork repositories
  const langCounts = {};
  for (const dev of developers) {
    for (const [lang, repoCount] of Object.entries(dev.repoStats?.languages || {})) {
      langCounts[lang] = (langCounts[lang] || 0) + repoCount;
    }
  }
  const languages = Object.entries(langCounts)
    .map(([name, repoCount]) => ({ name, count: repoCount }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Recent repository activity across cohort
  const recentRepositories = developers
    .flatMap((dev) =>
      (dev.repoStats?.repositories || dev.repoStats?.topRepositories || []).map((repo) => ({
        ...repo,
        ownerName: dev.displayName,
        ownerUsername: dev.username,
        ownerAvatar: dev.profile?.avatarUrl || null,
      })),
    )
    .sort((a, b) => new Date(b.pushedAt || 0).getTime() - new Date(a.pushedAt || 0).getTime())
    .slice(0, 8);

  return {
    windowDays,
    registeredCount: count,
    topDeveloper,
    topCommitDeveloper,
    mostConsistentDeveloper,
    mostActiveDeveloper,
    totalCommits,
    totalContributions,
    totalYearlyContributions,
    totalPullRequests,
    totalMergedPullRequests,
    totalIssues,
    totalActiveRepos,
    totalPublicRepos,
    totalStars,
    totalForks,
    averageScore,
    averageConsistency,
    dailySeries,
    weeklySeries,
    monthlySeries,
    languages,
    recentRepositories,
    recentActivity,
    weights: SCORING_WEIGHTS,
  };
}
