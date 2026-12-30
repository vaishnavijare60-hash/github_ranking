import { getWindowDates, computeConsistency } from './scoring.js';

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';
const MAX_EVENT_PAGES = 3;
const MAX_REPO_PAGES = 5;

function buildHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'MERITX-Developer-Analytics/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function parseRateLimit(headers) {
  const remaining = headers.get('x-ratelimit-remaining');
  const limit = headers.get('x-ratelimit-limit');
  const reset = headers.get('x-ratelimit-reset');
  if (remaining === null || limit === null) return null;
  return {
    remaining: Number(remaining),
    limit: Number(limit),
    resetAt: reset ? new Date(Number(reset) * 1000).toISOString() : null,
  };
}

function hasNextPage(linkHeader) {
  return typeof linkHeader === 'string' && linkHeader.includes('rel="next"');
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const rateLimit = parseRateLimit(res.headers);
    const link = res.headers.get('link');

    if (!res.ok) {
      let detail = `${res.status} ${res.statusText}`;
      try {
        const body = await res.json();
        if (body?.message) detail = `${res.status}: ${body.message}`;
      } catch {
        // ignore JSON parse failure
      }
      const err = new Error(`GitHub API request failed (${detail})`);
      err.status = res.status;
      err.rateLimit = rateLimit;
      throw err;
    }

    const data = await res.json();
    return { data, rateLimit, link };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Parses a single GitHub contribution calendar HTML snippet into date -> count entries.
 */
function parseContributionCalendarHtml(html) {
  const countsById = new Map();
  const tooltipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
  let tm;
  while ((tm = tooltipRegex.exec(html)) !== null) {
    const match = tm[2].match(/([\d,]+)\s+contribution/i);
    countsById.set(tm[1], match ? Number(match[1].replace(/,/g, '')) : 0);
  }

  const cellRegex = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*id="([^"]+)"[^>]*data-level="(\d+)"/g;
  const byDate = new Map();
  let parsedCells = 0;

  let cm;
  while ((cm = cellRegex.exec(html)) !== null) {
    parsedCells += 1;
    const date = cm[1];
    const id = cm[2];
    const count = countsById.get(id) ?? 0;
    byDate.set(date, count);
  }

  return { byDate, parsedCells };
}

/**
 * Fetches lifetime contribution calendar totals by iterating every UTC calendar year
 * from the developer's GitHub `created_at` year through the current UTC year,
 * deduplicating strictly by ISO date key (YYYY-MM-DD). Zero REST API rate-limit cost.
 */
export async function fetchLifetimeCalendar(username, createdAt) {
  const currentYear = new Date().getUTCFullYear();
  const startYear = createdAt ? Math.max(2008, new Date(createdAt).getUTCFullYear()) : currentYear;
  const mergedByDate = new Map();
  const yearBreakdown = {};

  for (let year = startYear; year <= currentYear; year += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(
        `https://github.com/users/${encodeURIComponent(username)}/contributions?from=${year}-01-01&to=${year}-12-31`,
        {
          headers: {
            'User-Agent': 'MERITX-Developer-Analytics/1.0',
            Accept: 'text/html',
          },
          signal: controller.signal,
        },
      );
      if (!res.ok) continue;
      const html = await res.text();
      const { byDate, parsedCells } = parseContributionCalendarHtml(html);
      if (parsedCells === 0) continue;

      let yearSum = 0;
      for (const [date, count] of byDate.entries()) {
        // Keep exact year date only to prevent cross-year Sunday/Saturday overlap double-counting
        if (!date.startsWith(`${year}-`)) continue;
        yearSum += count;
        mergedByDate.set(date, Math.max(mergedByDate.get(date) || 0, count));
      }
      yearBreakdown[year] = yearSum;
    } catch {
      // Skip failing year gracefully
    } finally {
      clearTimeout(timeout);
    }
  }

  const days = Array.from(mergedByDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, count }));

  return {
    totalContributions: days.reduce((s, d) => s + d.count, 0),
    activeDays: days.filter((d) => d.count > 0).length,
    startDate: createdAt ? createdAt.slice(0, 10) : days[0]?.date || null,
    endDate: new Date().toISOString().slice(0, 10),
    yearBreakdown,
  };
}

/**
 * Fetches GitHub's actual public profile contribution calendar HTML
 * (https://github.com/users/<username>/contributions).
 * This matches the exact green contribution graph shown on every developer's GitHub profile,
 * uses the exact same trailing UTC date window across all developers, and avoids REST
 * Events API omissions (missing PushEvent commit counts / private contributions).
 */
export async function fetchContributionCalendar(username, windowDays = 90) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(
      `https://github.com/users/${encodeURIComponent(username)}/contributions`,
      {
        headers: {
          'User-Agent': 'MERITX-Developer-Analytics/1.0',
          Accept: 'text/html',
        },
        signal: controller.signal,
      },
    );

    if (!res.ok) {
      throw new Error(`Contribution calendar request failed (${res.status} ${res.statusText})`);
    }

    const html = await res.text();
    const { byDate, parsedCells } = parseContributionCalendarHtml(html);

    let yearlyContributions = 0;
    let yearlyActiveDays = 0;
    for (const count of byDate.values()) {
      yearlyContributions += count;
      if (count > 0) yearlyActiveDays += 1;
    }

    if (parsedCells === 0) {
      throw new Error(`Could not parse contribution calendar for "${username}".`);
    }

    const windowDates = getWindowDates(windowDays);
    const daily = windowDates.map((date) => ({
      date,
      count: byDate.get(date) || 0,
    }));

    const windowContributions = daily.reduce((sum, d) => sum + d.count, 0);
    const windowActiveDays = daily.filter((d) => d.count > 0).length;

    const yearlyCalendar = Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, count]) => ({ date, count }));

    return {
      daily,
      yearlyCalendar,
      windowContributions,
      windowActiveDays,
      yearlyContributions,
      yearlyActiveDays,
      windowStart: windowDates[0],
      windowEnd: windowDates[windowDates.length - 1],
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchAllUserRepos(username, headers) {
  const repos = [];
  let latestRateLimit = null;

  for (let page = 1; page <= MAX_REPO_PAGES; page += 1) {
    const res = await fetchJson(
      `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&page=${page}`,
      { headers },
    );
    latestRateLimit = res.rateLimit || latestRateLimit;
    const chunk = Array.isArray(res.data) ? res.data : [];
    repos.push(...chunk);

    if (chunk.length < 100 || !hasNextPage(res.link)) {
      break;
    }
  }

  return { repos, rateLimit: latestRateLimit };
}

async function fetchAllPublicEventsInWindow(username, headers, sinceDate) {
  const events = [];
  let latestRateLimit = null;

  for (let page = 1; page <= MAX_EVENT_PAGES; page += 1) {
    const res = await fetchJson(
      `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}/events/public?per_page=100&page=${page}`,
      { headers },
    );
    latestRateLimit = res.rateLimit || latestRateLimit;
    const chunk = Array.isArray(res.data) ? res.data : [];
    if (chunk.length === 0) break;

    events.push(...chunk);

    const oldest = chunk[chunk.length - 1]?.created_at?.slice(0, 10);
    if (chunk.length < 100 || !hasNextPage(res.link) || (oldest && oldest < sinceDate)) {
      break;
    }
  }

  return { events, rateLimit: latestRateLimit };
}

function summarizeRepositories(repos, windowDays) {
  const cutoffMs = Date.now() - windowDays * 24 * 60 * 60 * 1000;
  const ownRepos = repos.filter((r) => !r.fork && !r.isFork);

  const languages = {};
  let totalStars = 0;
  let totalForks = 0;
  let recentlyActiveOwned = 0;

  for (const repo of ownRepos) {
    const stars = repo.stargazers_count ?? repo.stargazerCount ?? 0;
    const forks = repo.forks_count ?? repo.forkCount ?? 0;
    totalStars += stars;
    totalForks += forks;

    const lang =
      typeof repo.language === 'string'
        ? repo.language
        : repo.primaryLanguage?.name || null;
    if (lang) {
      languages[lang] = (languages[lang] || 0) + 1;
    }

    const pushed = repo.pushed_at || repo.pushedAt;
    if (pushed && new Date(pushed).getTime() >= cutoffMs) {
      recentlyActiveOwned += 1;
    }
  }

  const mappedRepos = [...ownRepos]
    .sort((a, b) => {
      const sa = a.stargazers_count ?? a.stargazerCount ?? 0;
      const sb = b.stargazers_count ?? b.stargazerCount ?? 0;
      if (sb !== sa) return sb - sa;
      const pa = new Date(a.pushed_at || a.pushedAt || 0).getTime();
      const pb = new Date(b.pushed_at || b.pushedAt || 0).getTime();
      return pb - pa;
    })
    .map((repo) => ({
      name: repo.name,
      fullName: repo.full_name || repo.nameWithOwner || repo.name,
      description: repo.description || '',
      url: repo.html_url || repo.url,
      language:
        typeof repo.language === 'string'
          ? repo.language
          : repo.primaryLanguage?.name || null,
      stars: repo.stargazers_count ?? repo.stargazerCount ?? 0,
      forks: repo.forks_count ?? repo.forkCount ?? 0,
      pushedAt: repo.pushed_at || repo.pushedAt || null,
      isArchived: Boolean(repo.archived ?? repo.isArchived),
    }));

  const topRepositories = mappedRepos.slice(0, 6);
  const sortedLanguages = Object.entries(languages).sort((a, b) => b[1] - a[1]);

  return {
    ownedCount: ownRepos.length,
    forkCount: repos.length - ownRepos.length,
    recentlyActiveOwned,
    totalStars,
    totalForks,
    primaryLanguage: sortedLanguages[0]?.[0] || null,
    languages,
    topRepositories,
    repositories: mappedRepos,
  };
}

/**
 * Fetches exact contribution data using GitHub GraphQL API (requires GITHUB_TOKEN).
 */
async function fetchDeveloperGraphQL(dev, { token, windowDays }) {
  const windowDates = getWindowDates(windowDays);
  const fromDate = new Date(`${windowDates[0]}T00:00:00.000Z`);
  const toDate = new Date();
  const yearStart = new Date(Date.now() - 364 * 24 * 60 * 60 * 1000);

  const query = `
    query ($login: String!, $from: DateTime!, $to: DateTime!, $yearFrom: DateTime!) {
      user(login: $login) {
        login
        name
        bio
        avatarUrl
        url
        company
        location
        createdAt
        followers { totalCount }
        following { totalCount }
        repositories(first: 100, ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
          totalCount
          nodes {
            name
            nameWithOwner
            description
            url
            isFork
            isArchived
            stargazerCount
            forkCount
            pushedAt
            primaryLanguage { name }
          }
        }
        yearlyCollection: contributionsCollection(from: $yearFrom, to: $to) {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
        mergedPRs: pullRequests(states: MERGED) {
          totalCount
        }
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalRepositoryContributions
          restrictedContributionsCount
          commitContributionsByRepository(maxRepositories: 50) {
            repository { nameWithOwner }
          }
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
      rateLimit {
        remaining
        limit
        resetAt
      }
    }
  `;

  const { data } = await fetchJson(GITHUB_GRAPHQL_URL, {
    method: 'POST',
    headers: {
      ...buildHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables: {
        login: dev.username,
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
        yearFrom: yearStart.toISOString(),
      },
    }),
  });

  if (data.errors?.length) {
    throw new Error(data.errors.map((e) => e.message).join('; '));
  }

  const user = data.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${dev.username}" not found.`);
  }

  const cc = user.contributionsCollection;
  const calendarDays = (cc.contributionCalendar?.weeks || []).flatMap((w) => w.contributionDays || []);
  const dayMap = new Map(calendarDays.map((d) => [d.date, d.contributionCount]));

  const dailyActivity = windowDates.map((date) => {
    const count = dayMap.get(date) || 0;
    return {
      date,
      count,
      commits: count,
      pullRequests: 0,
      issues: 0,
    };
  });

  const yearlyDays = (user.yearlyCollection?.contributionCalendar?.weeks || []).flatMap(
    (w) => w.contributionDays || [],
  );
  const yearlyCalendar = yearlyDays.map((d) => ({
    date: d.date,
    count: d.contributionCount || 0,
    commits: d.contributionCount || 0,
    pullRequests: 0,
    issues: 0,
  }));
  const yearlyContributions = user.yearlyCollection?.contributionCalendar?.totalContributions || 0;
  const yearlyActiveDays = yearlyDays.filter((d) => d.contributionCount > 0).length;

  const activeDays = dailyActivity.filter((d) => d.count > 0).length;
  const reposContributedSet = new Set(
    (cc.commitContributionsByRepository || []).map((r) => r.repository?.nameWithOwner).filter(Boolean),
  );
  const repoNodes = user.repositories?.nodes || [];
  const repoStats = summarizeRepositories(repoNodes, windowDays);

  const repositoryContributions = Math.max(
    cc.totalRepositoryContributions || 0,
    reposContributedSet.size,
    repoStats.recentlyActiveOwned,
  );

  const totalCommits = (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);

  return {
    record: {
      id: dev.id,
      displayName: dev.displayName,
      username: user.login,
      source: 'graphql',
      sourceLabel: 'GitHub GraphQL API (Exact)',
      commitDataSource: 'graphql',
      profile: {
        name: user.name || dev.displayName,
        login: user.login,
        bio: user.bio || '',
        avatarUrl: user.avatarUrl,
        profileUrl: user.url,
        company: user.company || null,
        location: user.location || null,
        publicRepos: user.repositories?.totalCount ?? repoStats.ownedCount,
        followers: user.followers?.totalCount ?? 0,
        following: user.following?.totalCount ?? 0,
        createdAt: user.createdAt,
      },
      metrics: {
        commits: totalCommits,
        totalContributions: cc.contributionCalendar?.totalContributions || totalCommits,
        yearlyContributions,
        yearlyActiveDays,
        consistency: computeConsistency(dailyActivity),
        activeDays,
        repositoryContributions,
        pullRequests: cc.totalPullRequestContributions || 0,
        mergedPullRequests: user.mergedPRs?.totalCount || 0,
        issues: cc.totalIssueContributions || 0,
      },
      repoStats,
      dailyActivity,
      yearlyCalendar,
      baseWindowDays: windowDays,
      windowStart: windowDates[0],
      windowEnd: windowDates[windowDates.length - 1],
      recentEventsCount: cc.contributionCalendar?.totalContributions || 0,
      fetchedAt: new Date().toISOString(),
      warnings: [],
    },
    rateLimit: data.data?.rateLimit || null,
  };
}

/**
 * Fetches accurate developer statistics without requiring a token:
 * 1. Exact GitHub profile contribution calendar (github.com/users/:username/contributions)
 *    for exact trailing window contributions, daily activity series, active days, and 1-year total.
 * 2. GitHub REST API (profile, paginated repositories, paginated public events) for avatars,
 *    bios, repo contributions, languages, stars, PRs, and issues.
 * 3. Falls back gracefully to cached profile/repo metadata if REST rate limit is hit while
 *    still refreshing the exact contribution calendar!
 */
async function fetchDeveloperREST(dev, { token, windowDays, cachedRecord = null, skipSearch = false }) {
  const headers = buildHeaders(token);
  const warnings = [];
  let latestRateLimit = null;
  const windowDates = getWindowDates(windowDays);
  const windowSet = new Set(windowDates);
  const sinceDate = windowDates[0];

  // Step 1: Fetch exact GitHub contribution calendar (ZERO REST API rate-limit cost)
  let calendar = null;
  try {
    calendar = await fetchContributionCalendar(dev.username, windowDays);
  } catch (err) {
    warnings.push(`Contribution calendar unavailable (${err.message}).`);
  }

  // Step 2: Fetch REST profile, paginated repos, and paginated events (with cache fallback on 403/429)
  let user = null;
  let repos = null;
  let events = [];
  let usedCachedMetadata = false;

  try {
    const userRes = await fetchJson(`${GITHUB_API_BASE}/users/${encodeURIComponent(dev.username)}`, { headers });
    latestRateLimit = userRes.rateLimit || latestRateLimit;
    user = userRes.data;

    const repoRes = await fetchAllUserRepos(dev.username, headers);
    latestRateLimit = repoRes.rateLimit || latestRateLimit;
    repos = repoRes.repos;

    const evRes = await fetchAllPublicEventsInWindow(dev.username, headers, sinceDate);
    latestRateLimit = evRes.rateLimit || latestRateLimit;
    events = evRes.events;
  } catch (err) {
    if (err.rateLimit) latestRateLimit = err.rateLimit;
    if (cachedRecord && (err.status === 403 || err.status === 429)) {
      usedCachedMetadata = true;
      warnings.push('GitHub REST API rate limit reached; refreshed contribution calendar with cached profile/repo metadata.');
    } else if (!calendar) {
      throw err;
    } else {
      warnings.push(`REST metadata fallback (${err.message}).`);
    }
  }

  const touchedRepos = new Set();
  const eventDailyMap = new Map(
    windowDates.map((date) => [date, { date, count: 0, commits: 0, pullRequests: 0, issues: 0 }]),
  );

  let eventPRs = 0;
  let eventMergedPRs = 0;
  let eventIssues = 0;
  let verifiedPushCommits = 0;
  let omittedPushPayloads = 0;
  const recentActivity = [];

  for (const ev of events) {
    if (!ev?.created_at) continue;
    const dateKey = ev.created_at.slice(0, 10);
    if (!windowSet.has(dateKey)) continue;

    const bucket = eventDailyMap.get(dateKey);
    const repoName = ev.repo?.name || null;
    if (repoName) {
      touchedRepos.add(repoName);
    }

    const repoUrl = repoName ? `https://github.com/${repoName}` : null;

    if (ev.type === 'PushEvent') {
      const payloadSize = Number(ev.payload?.size);
      const commitsLen = Array.isArray(ev.payload?.commits) ? ev.payload.commits.length : 0;
      const realPushCount = Math.max(
        Number.isFinite(payloadSize) && payloadSize > 0 ? payloadSize : 0,
        commitsLen,
      );
      const branch = typeof ev.payload?.ref === 'string'
        ? ev.payload.ref.replace(/^refs\/heads\//, '')
        : null;

      if (realPushCount > 0) {
        verifiedPushCommits += realPushCount;
        bucket.commits += realPushCount;
        bucket.count += realPushCount;
      } else {
        omittedPushPayloads += 1;
        bucket.count += 1;
      }

      if (recentActivity.length < 30) {
        recentActivity.push({
          id: String(ev.id || `${ev.type}-${ev.created_at}`),
          type: 'commit',
          eventType: ev.type,
          title:
            realPushCount > 0
              ? `Pushed ${realPushCount} commit${realPushCount === 1 ? '' : 's'}${branch ? ` to ${branch}` : ''}`
              : `Pushed changes${branch ? ` to ${branch}` : ''} (commit count omitted by GitHub API)`,
          repoName,
          repoUrl,
          createdAt: ev.created_at,
          date: dateKey,
        });
      }
    } else if (ev.type === 'PullRequestEvent') {
      const action = ev.payload?.action || 'updated';
      const merged = action === 'closed' && Boolean(ev.payload?.pull_request?.merged);
      const prTitle = ev.payload?.pull_request?.title || null;
      if (action === 'opened' || action === 'reopened' || !ev.payload?.action) {
        eventPRs += 1;
        bucket.pullRequests += 1;
      } else if (merged) {
        eventMergedPRs += 1;
      }
      bucket.count += 1;
      if (recentActivity.length < 30) {
        recentActivity.push({
          id: String(ev.id || `${ev.type}-${ev.created_at}`),
          type: 'pr',
          eventType: ev.type,
          title: `${merged ? 'Merged' : action.charAt(0).toUpperCase() + action.slice(1)} pull request${prTitle ? `: ${prTitle}` : ''}`,
          repoName,
          repoUrl: ev.payload?.pull_request?.html_url || repoUrl,
          createdAt: ev.created_at,
          date: dateKey,
        });
      }
    } else if (ev.type === 'IssuesEvent') {
      const action = ev.payload?.action || 'updated';
      const issueTitle = ev.payload?.issue?.title || null;
      if (action === 'opened' || action === 'reopened' || !ev.payload?.action) {
        eventIssues += 1;
        bucket.issues += 1;
      }
      bucket.count += 1;
      if (recentActivity.length < 30) {
        recentActivity.push({
          id: String(ev.id || `${ev.type}-${ev.created_at}`),
          type: 'issue',
          eventType: ev.type,
          title: `${action.charAt(0).toUpperCase() + action.slice(1)} issue${issueTitle ? `: ${issueTitle}` : ''}`,
          repoName,
          repoUrl: ev.payload?.issue?.html_url || repoUrl,
          createdAt: ev.created_at,
          date: dateKey,
        });
      }
    } else if (
      ev.type === 'CreateEvent' ||
      ev.type === 'PullRequestReviewEvent' ||
      ev.type === 'IssueCommentEvent' ||
      ev.type === 'ReleaseEvent' ||
      ev.type === 'CommitCommentEvent'
    ) {
      bucket.count += 1;
      if (recentActivity.length < 30) {
        const refType = ev.payload?.ref_type;
        const summary =
          ev.type === 'CreateEvent'
            ? `Created ${refType || 'resource'}${ev.payload?.ref ? ` ${ev.payload.ref}` : ''}`
            : ev.type === 'ReleaseEvent'
              ? `Published release${ev.payload?.release?.tag_name ? ` ${ev.payload.release.tag_name}` : ''}`
              : ev.type === 'PullRequestReviewEvent'
                ? 'Reviewed pull request'
                : ev.type === 'IssueCommentEvent'
                  ? 'Commented on issue/PR'
                  : 'Commented on commit';
        recentActivity.push({
          id: String(ev.id || `${ev.type}-${ev.created_at}`),
          type: 'repo',
          eventType: ev.type,
          title: summary,
          repoName,
          repoUrl,
          createdAt: ev.created_at,
          date: dateKey,
        });
      }
    }
  }

  // Include owned non-fork repos pushed within the exact same trailing window
  if (Array.isArray(repos)) {
    const cutoffMs = new Date(`${sinceDate}T00:00:00.000Z`).getTime();
    for (const repo of repos) {
      if (!repo.fork && repo.pushed_at && new Date(repo.pushed_at).getTime() >= cutoffMs) {
        if (repo.full_name) touchedRepos.add(repo.full_name);
      }
    }
  }

  // Use Search API sparingly for PR & merged PR counts if REST budget allows and not skipped
  let totalPRs = usedCachedMetadata ? (cachedRecord?.metrics?.pullRequests ?? eventPRs) : eventPRs;
  let totalMergedPRs = usedCachedMetadata
    ? (cachedRecord?.metrics?.mergedPullRequests ?? eventMergedPRs)
    : eventMergedPRs;
  let totalIssues = usedCachedMetadata ? (cachedRecord?.metrics?.issues ?? eventIssues) : eventIssues;

  if (!usedCachedMetadata && !skipSearch) {
    try {
      const prSearch = await fetchJson(
        `${GITHUB_API_BASE}/search/issues?q=${encodeURIComponent(`author:${dev.username} is:pr created:>=${sinceDate}`)}&per_page=1`,
        { headers },
      );
      if (typeof prSearch.data?.total_count === 'number') {
        totalPRs = Math.max(totalPRs, prSearch.data.total_count);
      }
    } catch (err) {
      if (err.status === 403 || err.status === 429) {
        warnings.push('Search API rate limit reached; using paginated event counts for PRs/issues.');
      }
    }
    if (totalPRs > 0) {
      try {
        const mergedSearch = await fetchJson(
          `${GITHUB_API_BASE}/search/issues?q=${encodeURIComponent(`author:${dev.username} is:pr is:merged created:>=${sinceDate}`)}&per_page=1`,
          { headers },
        );
        if (typeof mergedSearch.data?.total_count === 'number') {
          totalMergedPRs = Math.max(totalMergedPRs, mergedSearch.data.total_count);
        }
      } catch {
        // Keep event-derived merged PR count on search limit
      }
    }
  }

  // Build final daily activity series from the exact contribution calendar when available
  let dailyActivity;
  let commits;
  let totalContributions;
  let activeDays;
  let yearlyContributions = 0;
  let yearlyActiveDays = 0;
  let commitDataSource;

  if (calendar) {
    dailyActivity = calendar.daily.map((day) => {
      const evDay = eventDailyMap.get(day.date);
      const prCount = evDay?.pullRequests || 0;
      const issueCount = evDay?.issues || 0;
      const estimatedDayCommits = Math.max(0, day.count - prCount - issueCount);
      return {
        date: day.date,
        count: day.count,
        commits: estimatedDayCommits,
        pullRequests: prCount,
        issues: issueCount,
      };
    });

    totalContributions = calendar.windowContributions;
    activeDays = calendar.windowActiveDays;
    yearlyContributions = calendar.yearlyContributions;
    yearlyActiveDays = calendar.yearlyActiveDays;
    // Derive commit count consistently from the exact contribution calendar minus window PRs & issues
    commits = Math.max(0, totalContributions - totalPRs - totalIssues);
    commitDataSource = 'calendar';

    if (omittedPushPayloads > 0) {
      warnings.push(
        `GitHub REST Events omitted commit counts on ${omittedPushPayloads} PushEvent(s); using exact profile contribution calendar instead.`,
      );
    }
  } else {
    dailyActivity = Array.from(eventDailyMap.values());
    totalContributions = dailyActivity.reduce((s, d) => s + d.count, 0);
    activeDays = dailyActivity.filter((d) => d.count > 0).length;
    commits = verifiedPushCommits;
    commitDataSource = 'events-fallback';
  }

  const repoStats = Array.isArray(repos)
    ? summarizeRepositories(repos, windowDays)
    : cachedRecord?.repoStats || summarizeRepositories([], windowDays);

  const repositoryContributions = usedCachedMetadata
    ? Math.max(cachedRecord?.metrics?.repositoryContributions || 0, repoStats.recentlyActiveOwned)
    : Math.max(touchedRepos.size, repoStats.recentlyActiveOwned);

  const profile = user
    ? {
        name: user.name || dev.displayName,
        login: user.login,
        bio: user.bio || '',
        avatarUrl: user.avatar_url,
        profileUrl: user.html_url,
        company: user.company || null,
        location: user.location || null,
        publicRepos: user.public_repos ?? repoStats.ownedCount,
        followers: user.followers ?? 0,
        following: user.following ?? 0,
        createdAt: user.created_at,
      }
    : cachedRecord?.profile;

  // Step 3: Fetch lifetime contribution calendar (deduplicated per UTC date, zero REST quota!)
  let lifetimeCalendar = cachedRecord?.lifetimeCalendar || null;
  try {
    lifetimeCalendar = await fetchLifetimeCalendar(dev.username, profile?.createdAt);
  } catch {
    // Keep previously cached lifetime calendar if unavailable
  }

  return {
    record: {
      id: dev.id,
      displayName: dev.displayName,
      username: profile?.login || dev.username,
      source: 'rest',
      sourceLabel: calendar
        ? 'GitHub Contribution Calendar + REST API'
        : 'GitHub Public REST API',
      commitDataSource,
      profile,
      metrics: {
        commits,
        totalContributions,
        yearlyContributions,
        yearlyActiveDays,
        consistency: computeConsistency(dailyActivity),
        activeDays,
        repositoryContributions,
        pullRequests: totalPRs,
        mergedPullRequests: Math.min(totalMergedPRs, totalPRs || totalMergedPRs),
        issues: totalIssues,
      },
      repoStats,
      dailyActivity,
      yearlyCalendar: calendar?.yearlyCalendar
        ? calendar.yearlyCalendar.map((day) => {
            const evDay = eventDailyMap.get(day.date);
            return {
              date: day.date,
              count: day.count,
              commits: Math.max(0, day.count - (evDay?.pullRequests || 0) - (evDay?.issues || 0)),
              pullRequests: evDay?.pullRequests || 0,
              issues: evDay?.issues || 0,
            };
          })
        : dailyActivity,
      lifetimeCalendar,
      baseWindowDays: windowDays,
      recentActivity: usedCachedMetadata ? (cachedRecord?.recentActivity || []) : recentActivity,
      windowStart: windowDates[0],
      windowEnd: windowDates[windowDates.length - 1],
      recentEventsCount: usedCachedMetadata ? (cachedRecord?.recentEventsCount || 0) : events.length,
      fetchedAt: new Date().toISOString(),
      warnings,
    },
    rateLimit: latestRateLimit,
  };
}

export async function fetchAllDevelopers(
  registeredDevelopers,
  { token, windowDays, previousByUsername = new Map() },
) {
  const mode = token ? 'graphql' : 'rest';
  const results = [];
  const errors = [];
  let rateLimit = null;

  for (const dev of registeredDevelopers) {
    const cachedRecord = previousByUsername.get(dev.username.toLowerCase()) || null;
    try {
      const outcome =
        mode === 'graphql'
          ? await fetchDeveloperGraphQL(dev, { token, windowDays })
          : await fetchDeveloperREST(dev, { token, windowDays, cachedRecord });
      results.push({ ok: true, dev, record: outcome.record });
      if (outcome.rateLimit) {
        rateLimit = outcome.rateLimit;
      }
    } catch (err) {
      errors.push({ username: dev.username, message: err.message });
      if (err.rateLimit) {
        rateLimit = err.rateLimit;
      }
      results.push({ ok: false, dev, error: err.message });
    }
  }

  return { mode, results, errors, rateLimit };
}
