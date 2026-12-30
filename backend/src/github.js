import { getWindowDates, computeConsistency } from './scoring.js';

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';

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

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const rateLimit = parseRateLimit(res.headers);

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
    return { data, rateLimit };
  } finally {
    clearTimeout(timeout);
  }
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

    const lang = typeof repo.language === 'string'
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

  const topRepositories = [...ownRepos]
    .sort((a, b) => {
      const sa = a.stargazers_count ?? a.stargazerCount ?? 0;
      const sb = b.stargazers_count ?? b.stargazerCount ?? 0;
      if (sb !== sa) return sb - sa;
      const pa = new Date(a.pushed_at || a.pushedAt || 0).getTime();
      const pb = new Date(b.pushed_at || b.pushedAt || 0).getTime();
      return pb - pa;
    })
    .slice(0, 6)
    .map((repo) => ({
      name: repo.name,
      fullName: repo.full_name || repo.nameWithOwner || repo.name,
      description: repo.description || '',
      url: repo.html_url || repo.url,
      language: typeof repo.language === 'string' ? repo.language : repo.primaryLanguage?.name || null,
      stars: repo.stargazers_count ?? repo.stargazerCount ?? 0,
      forks: repo.forks_count ?? repo.forkCount ?? 0,
      pushedAt: repo.pushed_at || repo.pushedAt || null,
      isArchived: Boolean(repo.archived ?? repo.isArchived),
    }));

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
  };
}

/**
 * Fetches exact contribution data using GitHub GraphQL API (requires GITHUB_TOKEN).
 */
async function fetchDeveloperGraphQL(dev, { token, windowDays }) {
  const fromDate = new Date(Date.now() - (windowDays - 1) * 24 * 60 * 60 * 1000);
  fromDate.setUTCHours(0, 0, 0, 0);
  const toDate = new Date();

  const query = `
    query ($login: String!, $from: DateTime!, $to: DateTime!) {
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
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalRepositoryContributions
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

  const windowDates = getWindowDates(windowDays, toDate);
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

  return {
    record: {
      id: dev.id,
      displayName: dev.displayName,
      username: user.login,
      source: 'graphql',
      sourceLabel: 'GitHub GraphQL API (Exact)',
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
        commits: cc.totalCommitContributions || 0,
        consistency: computeConsistency(dailyActivity),
        activeDays,
        repositoryContributions,
        pullRequests: cc.totalPullRequestContributions || 0,
        issues: cc.totalIssueContributions || 0,
      },
      repoStats,
      dailyActivity,
      recentEventsCount: cc.contributionCalendar?.totalContributions || 0,
      fetchedAt: new Date().toISOString(),
      warnings: [],
    },
    rateLimit: data.data?.rateLimit || null,
  };
}

/**
 * Fetches public developer statistics via GitHub REST API (no token required).
 */
async function fetchDeveloperREST(dev, { token, windowDays, includeSearch = true }) {
  const headers = buildHeaders(token);
  const warnings = [];
  let latestRateLimit = null;

  const userRes = await fetchJson(`${GITHUB_API_BASE}/users/${encodeURIComponent(dev.username)}`, { headers });
  latestRateLimit = userRes.rateLimit || latestRateLimit;
  const user = userRes.data;

  const reposRes = await fetchJson(
    `${GITHUB_API_BASE}/users/${encodeURIComponent(dev.username)}/repos?per_page=100&sort=pushed`,
    { headers },
  );
  latestRateLimit = reposRes.rateLimit || latestRateLimit;
  const repos = Array.isArray(reposRes.data) ? reposRes.data : [];

  const eventsRes = await fetchJson(
    `${GITHUB_API_BASE}/users/${encodeURIComponent(dev.username)}/events/public?per_page=100`,
    { headers },
  );
  latestRateLimit = eventsRes.rateLimit || latestRateLimit;
  const events = Array.isArray(eventsRes.data) ? eventsRes.data : [];

  const windowDates = getWindowDates(windowDays);
  const windowSet = new Set(windowDates);
  const dailyMap = new Map(
    windowDates.map((date) => [date, { date, count: 0, commits: 0, pullRequests: 0, issues: 0 }]),
  );

  let eventCommits = 0;
  let eventPRs = 0;
  let eventIssues = 0;
  const touchedRepos = new Set();

  for (const ev of events) {
    if (!ev?.created_at) continue;
    const dateKey = ev.created_at.slice(0, 10);
    if (!windowSet.has(dateKey)) continue;

    const bucket = dailyMap.get(dateKey);
    if (ev.repo?.name) {
      touchedRepos.add(ev.repo.name);
    }

    if (ev.type === 'PushEvent') {
      const payloadSize = Number(ev.payload?.size);
      const commitsLen = Array.isArray(ev.payload?.commits) ? ev.payload.commits.length : 0;
      const pushCount = Math.max(Number.isFinite(payloadSize) ? payloadSize : 0, commitsLen, 1);
      eventCommits += pushCount;
      bucket.commits += pushCount;
      bucket.count += pushCount;
    } else if (ev.type === 'PullRequestEvent') {
      const action = ev.payload?.action;
      if (action === 'opened' || action === 'reopened' || !action) {
        eventPRs += 1;
        bucket.pullRequests += 1;
      }
      bucket.count += 1;
    } else if (ev.type === 'IssuesEvent') {
      const action = ev.payload?.action;
      if (action === 'opened' || action === 'reopened' || !action) {
        eventIssues += 1;
        bucket.issues += 1;
      }
      bucket.count += 1;
    } else if (
      ev.type === 'CreateEvent' ||
      ev.type === 'PullRequestReviewEvent' ||
      ev.type === 'IssueCommentEvent' ||
      ev.type === 'ReleaseEvent' ||
      ev.type === 'CommitCommentEvent'
    ) {
      bucket.count += 1;
    }
  }

  // Add owned repos pushed within the window even when events have aged past the 100-event cap
  const cutoffMs = Date.now() - windowDays * 24 * 60 * 60 * 1000;
  for (const repo of repos) {
    if (!repo.fork && repo.pushed_at && new Date(repo.pushed_at).getTime() >= cutoffMs) {
      if (repo.full_name) touchedRepos.add(repo.full_name);
    }
  }

  // Optionally supplement PR and Issue totals using GitHub Search API (strictly rate-limit safe)
  let totalPRs = eventPRs;
  let totalIssues = eventIssues;

  if (includeSearch) {
    const sinceDate = windowDates[0];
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
        warnings.push('Search API rate limit reached; using public event counts for PRs/issues.');
      }
    }
  }

  const dailyActivity = Array.from(dailyMap.values());
  const activeDays = dailyActivity.filter((d) => d.count > 0).length;
  const repoStats = summarizeRepositories(repos, windowDays);

  // If GitHub only returned a small event buffer (e.g., private commits hidden without token),
  // note it transparently so visitors understand the REST vs GraphQL scope.
  if (events.length === 0 && repoStats.ownedCount > 0) {
    warnings.push('No recent public events returned by GitHub REST API. Add GITHUB_TOKEN for full contribution calendar.');
  }

  return {
    record: {
      id: dev.id,
      displayName: dev.displayName,
      username: user.login,
      source: 'rest',
      sourceLabel: 'GitHub Public REST API',
      profile: {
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
      },
      metrics: {
        commits: eventCommits,
        consistency: computeConsistency(dailyActivity),
        activeDays,
        repositoryContributions: Math.max(touchedRepos.size, repoStats.recentlyActiveOwned),
        pullRequests: totalPRs,
        issues: totalIssues,
      },
      repoStats,
      dailyActivity,
      recentEventsCount: events.length,
      fetchedAt: new Date().toISOString(),
      warnings,
    },
    rateLimit: latestRateLimit,
  };
}

export async function fetchAllDevelopers(registeredDevelopers, { token, windowDays }) {
  const mode = token ? 'graphql' : 'rest';
  const results = [];
  const errors = [];
  let rateLimit = null;

  for (const dev of registeredDevelopers) {
    try {
      const outcome =
        mode === 'graphql'
          ? await fetchDeveloperGraphQL(dev, { token, windowDays })
          : await fetchDeveloperREST(dev, { token, windowDays, includeSearch: true });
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
