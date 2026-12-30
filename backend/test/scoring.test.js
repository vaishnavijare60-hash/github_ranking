import test from 'node:test';
import assert from 'node:assert/strict';
import { SCORING_WEIGHTS } from '../src/config.js';
import {
  computeConsistency,
  computeStreaks,
  rankDevelopers,
  buildDashboardAggregates,
  buildMonthlySeries,
  sliceDeveloperToWindow,
  getWindowDates,
} from '../src/scoring.js';

test('MERITX scoring weights match specification and sum to 100%', () => {
  assert.equal(SCORING_WEIGHTS.commits, 0.30);
  assert.equal(SCORING_WEIGHTS.consistency, 0.25);
  assert.equal(SCORING_WEIGHTS.activeDays, 0.15);
  assert.equal(SCORING_WEIGHTS.repositoryContributions, 0.15);
  assert.equal(SCORING_WEIGHTS.pullRequests, 0.10);
  assert.equal(SCORING_WEIGHTS.issues, 0.05);

  const sum = Object.values(SCORING_WEIGHTS).reduce((acc, w) => acc + w, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `Expected weights to sum to 1, got ${sum}`);
});

test('computeConsistency rewards steady cadence over a single large burst', () => {
  const dates = getWindowDates(28, new Date('2026-12-30T00:00:00Z'));

  const steady = dates.map((date) => ({ date, count: 2 }));
  const burst = dates.map((date, idx) => ({ date, count: idx === 5 ? 56 : 0 }));
  const empty = dates.map((date) => ({ date, count: 0 }));

  const steadyScore = computeConsistency(steady);
  const burstScore = computeConsistency(burst);
  const emptyScore = computeConsistency(empty);

  assert.equal(emptyScore, 0);
  assert.ok(steadyScore > 90, `Expected steady score > 90, got ${steadyScore}`);
  assert.ok(steadyScore > burstScore * 2, `Expected steady (${steadyScore}) >> burst (${burstScore})`);
});

test('computeStreaks computes longest and current streaks accurately', () => {
  const series = [
    { date: '2026-12-24', count: 1 },
    { date: '2026-12-25', count: 3 },
    { date: '2026-12-26', count: 2 },
    { date: '2026-12-27', count: 0 },
    { date: '2026-12-28', count: 4 },
    { date: '2026-12-29', count: 1 },
    { date: '2026-12-30', count: 0 },
  ];

  const streaks = computeStreaks(series);
  assert.equal(streaks.longest, 3);
  assert.equal(streaks.current, 2);
});

test('rankDevelopers applies weighted scoring, ordering, and rank deltas accurately', () => {
  const devs = [
    {
      id: 'a',
      displayName: 'Alpha',
      username: 'alpha',
      metrics: {
        commits: 100,
        consistency: 100,
        activeDays: 50,
        repositoryContributions: 10,
        pullRequests: 20,
        issues: 10,
      },
      dailyActivity: [],
    },
    {
      id: 'b',
      displayName: 'Beta',
      username: 'beta',
      metrics: {
        commits: 50,
        consistency: 60,
        activeDays: 25,
        repositoryContributions: 5,
        pullRequests: 10,
        issues: 5,
      },
      dailyActivity: [],
    },
    {
      id: 'c',
      displayName: 'Gamma',
      username: 'gamma',
      metrics: {
        commits: 0,
        consistency: 0,
        activeDays: 0,
        repositoryContributions: 0,
        pullRequests: 0,
        issues: 0,
      },
      dailyActivity: [],
    },
  ];

  const ranked = rankDevelopers(devs, { alpha: 2, beta: 1, gamma: 3 });

  assert.equal(ranked[0].username, 'alpha');
  assert.equal(ranked[0].score, 100);
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].scoreRank, 1);
  assert.equal(ranked[0].commitRank, 1);
  assert.equal(ranked[0].rankDelta, 1);

  assert.equal(ranked[1].username, 'beta');
  // 0.30*50 + 0.25*60 + 0.15*50 + 0.15*50 + 0.10*50 + 0.05*50 = 15 + 15 + 7.5 + 7.5 + 5 + 2.5 = 52.5
  assert.equal(ranked[1].score, 52.5);
  assert.equal(ranked[1].rank, 2);
  assert.equal(ranked[1].scoreRank, 2);
  assert.equal(ranked[1].commitRank, 2);
  assert.equal(ranked[1].rankDelta, -1);

  assert.equal(ranked[2].username, 'gamma');
  assert.equal(ranked[2].score, 0);
  assert.equal(ranked[2].rank, 3);
  assert.equal(ranked[2].scoreRank, 3);
  assert.equal(ranked[2].commitRank, 3);
  assert.equal(ranked[2].rankDelta, 0);

  const summary = buildDashboardAggregates(ranked, 90);
  assert.equal(summary.totalCommits, 150);
  assert.equal(summary.registeredCount, 3);
  assert.equal(summary.topDeveloper.username, 'alpha');
  assert.equal(summary.topCommitDeveloper.username, 'alpha');
});

test('rankDevelopers tracks independent scoreRank and commitRank when they diverge', () => {
  const devs = [
    {
      id: 'high-commits',
      displayName: 'CommitLeader',
      username: 'commitleader',
      metrics: {
        commits: 200,
        consistency: 10,
        activeDays: 5,
        repositoryContributions: 1,
        pullRequests: 0,
        issues: 0,
      },
      dailyActivity: [],
    },
    {
      id: 'well-rounded',
      displayName: 'AllRounder',
      username: 'allrounder',
      metrics: {
        commits: 100,
        consistency: 90,
        activeDays: 50,
        repositoryContributions: 10,
        pullRequests: 15,
        issues: 8,
      },
      dailyActivity: [],
    },
  ];

  const ranked = rankDevelopers(devs);
  // AllRounder wins overall weighted score
  assert.equal(ranked[0].username, 'allrounder');
  assert.equal(ranked[0].scoreRank, 1);
  assert.equal(ranked[0].commitRank, 2);

  // CommitLeader is strictly #1 by total commits
  assert.equal(ranked[1].username, 'commitleader');
  assert.equal(ranked[1].scoreRank, 2);
  assert.equal(ranked[1].commitRank, 1);

  const summary = buildDashboardAggregates(ranked, 90);
  assert.equal(summary.topDeveloper.username, 'allrounder');
  assert.equal(summary.topCommitDeveloper.username, 'commitleader');
});

test('sliceDeveloperToWindow and buildMonthlySeries compute exact filtered windows', () => {
  const dates = getWindowDates(90, new Date('2026-12-30T00:00:00Z'));
  const yearlyCalendar = dates.map((date, idx) => ({
    date,
    count: idx >= 83 ? 2 : idx >= 60 ? 1 : 0, // 14 in last 7d, 37 in last 30d
    commits: idx >= 83 ? 2 : idx >= 60 ? 1 : 0,
    pullRequests: 0,
    issues: 0,
  }));

  const dev = {
    id: 'test',
    displayName: 'Test',
    username: 'testuser',
    baseWindowDays: 90,
    yearlyCalendar,
    dailyActivity: yearlyCalendar,
    repoStats: { ownedCount: 3, repositories: [] },
    metrics: { commits: 37, totalContributions: 37, activeDays: 30, consistency: 50, repositoryContributions: 2, pullRequests: 0, mergedPullRequests: 0, issues: 0 },
  };

  const w7 = sliceDeveloperToWindow(dev, 7);
  assert.equal(w7.metrics.totalContributions, 14);
  assert.equal(w7.metrics.activeDays, 7);

  const w30 = sliceDeveloperToWindow(dev, 30);
  assert.equal(w30.metrics.totalContributions, 37);
  assert.equal(w30.metrics.activeDays, 30);

  const monthly = buildMonthlySeries(yearlyCalendar);
  assert.ok(monthly.length >= 3);
  const totalFromMonths = monthly.reduce((s, m) => s + m.total, 0);
  assert.equal(totalFromMonths, 37);
});
