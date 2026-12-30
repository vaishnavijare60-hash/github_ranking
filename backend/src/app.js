import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { CONFIG, REGISTERED_DEVELOPERS, SCORING_METADATA, SCORING_WEIGHTS } from './config.js';
import { getLeaderboardPayload, syncAll } from './sync.js';
import { loadHistory } from './store.js';
import { buildDashboardAggregates, rankDevelopers, sliceDeveloperToWindow } from './scoring.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIST_DIR = path.resolve(__dirname, '../../frontend/dist');
const HAS_FRONTEND_DIST = fs.existsSync(path.join(FRONTEND_DIST_DIR, 'index.html'));

const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        CONFIG.corsOrigins.includes(origin) ||
        CONFIG.corsOrigins.includes('*') ||
        origin.endsWith('.vercel.app') ||
        origin.endsWith('.code-host.online')
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  }),
);

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const ALLOWED_WINDOWS = new Set([7, 30, 90, 365]);
let memoPayload = null;
let memoLoadedAt = 0;
let inFlightLoad = null;
const MEMO_TTL_MS = 30 * 1000;

function clearMemoCache() {
  memoPayload = null;
  memoLoadedAt = 0;
}

async function getCachedPayload() {
  if (memoPayload && Date.now() - memoLoadedAt < MEMO_TTL_MS) {
    return memoPayload;
  }
  if (!inFlightLoad) {
    inFlightLoad = getLeaderboardPayload()
      .then((data) => {
        memoPayload = data;
        memoLoadedAt = Date.now();
        return data;
      })
      .finally(() => {
        inFlightLoad = null;
      });
  }
  return inFlightLoad;
}

function parseWindow(raw) {
  const num = Number(String(raw || '').replace(/d$/i, ''));
  return ALLOWED_WINDOWS.has(num) ? num : 90;
}

function buildWindowedPayload(basePayload, requestedWindow) {
  const baseWindow = basePayload.windowDays || 90;
  const hasFullCalendar = basePayload.developers.some(
    (d) => Array.isArray(d.yearlyCalendar) && d.yearlyCalendar.length > 0,
  );

  if (requestedWindow === baseWindow || !hasFullCalendar) {
    const ranked = rankDevelopers(basePayload.developers, {});
    const enrichedSummary = buildDashboardAggregates(ranked, baseWindow);
    return {
      ...basePayload,
      activeWindowDays: baseWindow,
      supportsTimeFilters: hasFullCalendar,
      summary: {
        ...basePayload.summary,
        mostConsistentDeveloper: enrichedSummary.mostConsistentDeveloper,
        mostActiveDeveloper: enrichedSummary.mostActiveDeveloper,
        recentActivity: enrichedSummary.recentActivity,
      },
      developers: basePayload.developers,
      formula: SCORING_METADATA,
    };
  }

  const sliced = basePayload.developers.map((dev) => sliceDeveloperToWindow(dev, requestedWindow));
  const ranked = rankDevelopers(sliced, {});
  const summary = buildDashboardAggregates(ranked, requestedWindow);

  return {
    ...basePayload,
    windowDays: requestedWindow,
    activeWindowDays: requestedWindow,
    supportsTimeFilters: true,
    summary,
    developers: ranked,
    formula: SCORING_METADATA,
  };
}

app.get('/api/health', async (_req, res) => {
  const payload = await getCachedPayload().catch(() => null);
  res.json({
    status: 'ok',
    service: 'MERITX API',
    dataMode: CONFIG.githubToken ? 'graphql' : 'rest',
    hasToken: Boolean(CONFIG.githubToken),
    windowDays: CONFIG.windowDays,
    availableWindows: [7, 30, 90, 365],
    registeredDevelopers: REGISTERED_DEVELOPERS.length,
    lastSynced: payload?.lastSynced || null,
    rateLimit: payload?.rateLimit || null,
  });
});

app.get('/api/formula', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({
    name: 'MERITX Composite Developer Score',
    scale: { min: 0, max: 100 },
    windowDays: CONFIG.windowDays,
    normalization:
      'Commits, active days, repository contributions, pull requests, and issues are normalized against the cohort maximum (value / max × 100). Contribution consistency is scored directly on a 0–100 cadence scale combining active-week coverage (50%), weekly evenness (30%), and streak resilience (20%).',
    weights: SCORING_WEIGHTS,
    factors: SCORING_METADATA,
  });
});

app.get('/api/leaderboard', async (req, res, next) => {
  try {
    const basePayload = await getCachedPayload();
    const requestedWindow = parseWindow(req.query.window);
    const payload = buildWindowedPayload(basePayload, requestedWindow);

    const sortKey = typeof req.query.sort === 'string' ? req.query.sort : 'score';
    const order = req.query.order === 'asc' ? 1 : -1;

    const sortedDevelopers = [...payload.developers].sort((a, b) => {
      switch (sortKey) {
        case 'rank':
          return (a.rank - b.rank) * (order === -1 ? 1 : -1);
        case 'commits':
          if (b.metrics.commits !== a.metrics.commits) {
            return (a.metrics.commits - b.metrics.commits) * order;
          }
          return (b.metrics.activeDays - a.metrics.activeDays) || a.username.localeCompare(b.username);
        case 'activeDays':
          return (a.metrics.activeDays - b.metrics.activeDays) * order;
        case 'repositories':
        case 'repositoryContributions':
          return (a.metrics.repositoryContributions - b.metrics.repositoryContributions) * order;
        case 'consistency':
          return (a.metrics.consistency - b.metrics.consistency) * order;
        case 'pullRequests':
          return (a.metrics.pullRequests - b.metrics.pullRequests) * order;
        case 'issues':
          return (a.metrics.issues - b.metrics.issues) * order;
        case 'name':
          return a.displayName.localeCompare(b.displayName) * (order === -1 ? -1 : 1);
        case 'score':
        default:
          if (b.score !== a.score) {
            return (a.score - b.score) * order;
          }
          return (b.metrics.commits - a.metrics.commits) || a.username.localeCompare(b.username);
      }
    });

    res.setHeader('Cache-Control', 'private, max-age=15');
    res.json({
      ...payload,
      developers: sortedDevelopers,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/developers/:username', async (req, res, next) => {
  try {
    const basePayload = await getCachedPayload();
    const requestedWindow = parseWindow(req.query.window);
    const payload = buildWindowedPayload(basePayload, requestedWindow);

    const target = req.params.username.toLowerCase();
    const developer = payload.developers.find(
      (d) => d.username.toLowerCase() === target || d.id.toLowerCase() === target,
    );

    if (!developer) {
      return res.status(404).json({ error: `Developer "${req.params.username}" is not registered in MERITX.` });
    }

    const repoPage = Math.max(1, Number(req.query.repoPage) || 1);
    const repoLimit = Math.min(50, Math.max(1, Number(req.query.repoLimit) || 12));
    const allRepos = developer.repoStats?.repositories || developer.repoStats?.topRepositories || [];
    const start = (repoPage - 1) * repoLimit;
    const paginatedRepos = allRepos.slice(start, start + repoLimit);

    const rankHistory = (basePayload.history || [])
      .map((snap) => {
        const entry = (snap.entries || []).find(
          (e) => e.username.toLowerCase() === developer.username.toLowerCase(),
        );
        return entry
          ? {
              timestamp: snap.timestamp,
              date: snap.date,
              rank: entry.rank,
              score: entry.score,
              commits: entry.commits,
            }
          : null;
      })
      .filter(Boolean);

    res.setHeader('Cache-Control', 'private, max-age=15');
    res.json({
      developer,
      repositories: {
        items: paginatedRepos,
        total: allRepos.length,
        page: repoPage,
        limit: repoLimit,
        totalPages: Math.max(1, Math.ceil(allRepos.length / repoLimit)),
      },
      rankHistory,
      lastSynced: basePayload.lastSynced,
      dataMode: basePayload.dataMode,
      dataModeLabel: basePayload.dataModeLabel,
      windowDays: requestedWindow,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/repositories', async (req, res, next) => {
  try {
    const basePayload = await getCachedPayload();
    const ownerFilter = typeof req.query.owner === 'string' ? req.query.owner.trim().toLowerCase() : '';
    const langFilter = typeof req.query.language === 'string' ? req.query.language.trim().toLowerCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const sortKey = typeof req.query.sort === 'string' ? req.query.sort : 'updated';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 12));

    const allRepos = basePayload.developers.flatMap((dev) =>
      (dev.repoStats?.repositories || dev.repoStats?.topRepositories || []).map((repo) => ({
        ...repo,
        ownerName: dev.displayName,
        ownerUsername: dev.username,
        ownerAvatar: dev.profile?.avatarUrl || null,
      })),
    );

    const languages = Array.from(
      new Set(allRepos.map((r) => r.language).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));

    let filtered = allRepos;
    if (ownerFilter && ownerFilter !== 'all') {
      filtered = filtered.filter((r) => r.ownerUsername.toLowerCase() === ownerFilter);
    }
    if (langFilter && langFilter !== 'all') {
      filtered = filtered.filter((r) => (r.language || '').toLowerCase() === langFilter);
    }
    if (search) {
      filtered = filtered.filter(
        (r) =>
          r.name.toLowerCase().includes(search) ||
          (r.description || '').toLowerCase().includes(search) ||
          (r.language || '').toLowerCase().includes(search) ||
          r.ownerUsername.toLowerCase().includes(search),
      );
    }

    filtered.sort((a, b) => {
      switch (sortKey) {
        case 'stars':
          return b.stars - a.stars || b.forks - a.forks;
        case 'forks':
          return b.forks - a.forks || b.stars - a.stars;
        case 'name':
          return a.name.localeCompare(b.name);
        case 'updated':
        default:
          return new Date(b.pushedAt || 0).getTime() - new Date(a.pushedAt || 0).getTime();
      }
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const items = filtered.slice((safePage - 1) * limit, safePage * limit);

    res.setHeader('Cache-Control', 'private, max-age=15');
    res.json({
      items,
      total,
      totalAll: allRepos.length,
      page: safePage,
      limit,
      totalPages,
      languages,
      owners: basePayload.developers.map((d) => ({
        displayName: d.displayName,
        username: d.username,
      })),
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/history', async (_req, res, next) => {
  try {
    const history = await loadHistory();
    const earliestTime = history.length > 0 ? new Date(history[0].timestamp).getTime() : null;
    const latestTime = history.length > 0 ? new Date(history[history.length - 1].timestamp).getTime() : null;
    const spanDays =
      earliestTime && latestTime ? Math.round(((latestTime - earliestTime) / 86400000) * 10) / 10 : 0;

    const computePeriodDeltas = (days) => {
      if (history.length < 2 || !latestTime) {
        return { available: false, reason: 'Need at least 2 sync snapshots.', deltas: [] };
      }
      const minRequiredDays = days === 7 ? 1 : days === 30 ? 7 : 30;
      if (spanDays < minRequiredDays) {
        return {
          available: false,
          reason: `Insufficient history for ${days}-day comparison (${spanDays}d recorded across ${history.length} snapshots).`,
          deltas: [],
        };
      }
      const cutoff = latestTime - days * 86400000;
      const baseline = history.find((s) => new Date(s.timestamp).getTime() >= cutoff);
      const latest = history[history.length - 1];
      if (!baseline || baseline === latest) {
        return {
          available: false,
          reason: `Insufficient history for ${days}-day span (${spanDays}d recorded across ${history.length} snapshots).`,
          deltas: [],
        };
      }
      const baseMap = new Map((baseline.entries || []).map((e) => [e.username.toLowerCase(), e]));
      const deltas = (latest.entries || []).map((curr) => {
        const prev = baseMap.get(curr.username.toLowerCase());
        return {
          username: curr.username,
          displayName: curr.displayName,
          currentRank: curr.rank,
          previousRank: prev ? prev.rank : null,
          rankDelta: prev ? prev.rank - curr.rank : null,
          currentScore: curr.score,
          previousScore: prev ? prev.score : null,
          scoreDelta: prev ? Math.round((curr.score - prev.score) * 10) / 10 : null,
        };
      });
      return {
        available: true,
        from: baseline.timestamp,
        to: latest.timestamp,
        deltas,
      };
    };

    res.setHeader('Cache-Control', 'private, max-age=15');
    res.json({
      snapshots: history,
      count: history.length,
      spanDays,
      periods: {
        '7d': computePeriodDeltas(7),
        '30d': computePeriodDeltas(30),
        '90d': computePeriodDeltas(90),
      },
    });
  } catch (err) {
    next(err);
  }
});

app.post('/api/sync', async (req, res, next) => {
  try {
    const force = Boolean(req.body?.force);
    const payload = await syncAll({ force });
    clearMemoCache();
    memoPayload = payload;
    memoLoadedAt = Date.now();
    res.json({
      ...payload,
      activeWindowDays: payload.windowDays,
      supportsTimeFilters: payload.developers.some(
        (d) => Array.isArray(d.yearlyCalendar) && d.yearlyCalendar.length > 0,
      ),
      formula: SCORING_METADATA,
    });
  } catch (err) {
    next(err);
  }
});

if (HAS_FRONTEND_DIST) {
  app.use(express.static(FRONTEND_DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    return res.sendFile(path.join(FRONTEND_DIST_DIR, 'index.html'));
  });
}

app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

app.use((err, _req, res, _next) => {
  const status = Number(err.status) || 500;
  res.status(status).json({
    error: err.message || 'Internal server error',
    errors: err.errors || undefined,
  });
});

export default app;
