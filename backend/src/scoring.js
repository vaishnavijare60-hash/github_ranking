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
 * Computes longest and current consecutive active-day streaks from an ordered daily activity array.
 */
export function computeStreaks(dailySeries) {
  let longest = 0;
  let running = 0;

  for (const day of dailySeries) {
    if (day.count > 0) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  let current = 0;
  for (let i = dailySeries.length - 1; i >= 0; i--) {
    if (dailySeries[i].count > 0) {
      current += 1;
    } else if (i === dailySeries.length - 1) {
      // Allow today to be empty without breaking yesterday's active streak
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

  // Group into 7-day buckets (oldest to newest)
  const weeks = [];
  for (let i = 0; i < dailySeries.length; i += 7) {
    const slice = dailySeries.slice(i, i + 7);
    const weekTotal = slice.reduce((sum, d) => sum + (Number(d.count) || 0), 0);
    weeks.push(weekTotal);
  }

  const activeWeeks = weeks.filter((w) => w > 0).length;
  const activeWeekRatio = weeks.length > 0 ? activeWeeks / weeks.length : 0;

  // Evenness score across weeks using inverse coefficient of variation
  const mean = totalActivity / weeks.length;
  const variance = weeks.reduce((sum, w) => sum + (w - mean) ** 2, 0) / weeks.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 99;
  const evenness = 1 / (1 + cv * 0.65);

  // Streak resilience scaled proportionally to window length
  const { longest } = computeStreaks(dailySeries);
  const streakTarget = Math.min(21, Math.max(7, Math.round(dailySeries.length / 6)));
  const streakScore = Math.min(1, longest / streakTarget);

  const raw = (activeWeekRatio * 0.5 + evenness * 0.3 + streakScore * 0.2) * 100;
  return round(Math.max(0, Math.min(100, raw)), 1);
}

/**
 * Normalizes a value against the cohort maximum onto a 0–100 scale.
 */
function normalize(value, maxValue) {
  if (!maxValue || maxValue <= 0 || !value || value <= 0) {
    return 0;
  }
  return Math.min(100, (value / maxValue) * 100);
}

/**
 * Deterministic comparator for MERITX overall score rankings.
 */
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

/**
 * Deterministic comparator for Total Commits rankings.
 */
export function compareByCommits(a, b) {
  if (b.metrics.commits !== a.metrics.commits) return b.metrics.commits - a.metrics.commits;
  if (b.metrics.activeDays !== a.metrics.activeDays) return b.metrics.activeDays - a.metrics.activeDays;
  if (b.score !== a.score) return b.score - a.score;
  return a.username.localeCompare(b.username);
}

/**
 * Scores, ranks, and compares a list of raw developer records.
 * Applies exact MERITX weights:
 * Commits 30%, Consistency 25%, Active days 15%, Repository contributions 15%, PRs 10%, Issues 5%.
 * Also calculates independent `scoreRank` and `commitRank` for transparent dual ranking.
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
      issues: Math.max(0, Number(dev.metrics?.issues) || 0),
    };

    return {
      ...dev,
      metrics,
      streaks,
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
      // Consistency is already expressed on a 0–100 cadence scale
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

  // Independent commit rank (strictly highest commit count = #1)
  const commitOrdered = [...scored].sort(compareByCommits);
  const commitRankByUser = new Map(commitOrdered.map((dev, idx) => [dev.username.toLowerCase(), idx + 1]));

  // Overall MERITX weighted score rank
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
 * Builds summary KPIs and aggregated time-series charts from ranked developers.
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
  const totalIssues = developers.reduce((s, d) => s + d.metrics.issues, 0);
  const totalActiveRepos = developers.reduce((s, d) => s + d.metrics.repositoryContributions, 0);
  const totalPublicRepos = developers.reduce((s, d) => s + (d.profile?.publicRepos || 0), 0);
  const totalStars = developers.reduce((s, d) => s + (d.repoStats?.totalStars || 0), 0);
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

  // Aggregate daily contribution series across the cohort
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

  // Build weekly series for cleaner visual cadence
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

  // Language distribution across all owned non-fork repositories
  const langCounts = {};
  for (const dev of developers) {
    for (const [lang, repoCount] of Object.entries(dev.repoStats?.languages || {})) {
      langCounts[lang] = (langCounts[lang] || 0) + repoCount;
    }
  }
  const languages = Object.entries(langCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    windowDays,
    registeredCount: count,
    topDeveloper,
    topCommitDeveloper,
    totalCommits,
    totalContributions,
    totalYearlyContributions,
    totalPullRequests,
    totalIssues,
    totalActiveRepos,
    totalPublicRepos,
    totalStars,
    averageScore,
    averageConsistency,
    dailySeries,
    weeklySeries,
    languages,
    weights: SCORING_WEIGHTS,
  };
}
