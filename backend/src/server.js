import express from 'express';
import cors from 'cors';
import { CONFIG, REGISTERED_DEVELOPERS, SCORING_METADATA, SCORING_WEIGHTS } from './config.js';
import { getLeaderboardPayload, syncAll } from './sync.js';
import { loadCache, loadHistory } from './store.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || CONFIG.corsOrigins.includes(origin) || CONFIG.corsOrigins.includes('*')) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  }),
);

// Basic security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', async (_req, res) => {
  const cache = await loadCache();
  res.json({
    status: 'ok',
    service: 'MERITX API',
    dataMode: CONFIG.githubToken ? 'graphql' : 'rest',
    hasToken: Boolean(CONFIG.githubToken),
    windowDays: CONFIG.windowDays,
    registeredDevelopers: REGISTERED_DEVELOPERS.length,
    lastSynced: cache?.lastSynced || null,
    rateLimit: cache?.rateLimit || null,
  });
});

app.get('/api/formula', (_req, res) => {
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
    const payload = await getLeaderboardPayload();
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

    res.json({
      ...payload,
      developers: sortedDevelopers,
      formula: SCORING_METADATA,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/developers/:username', async (req, res, next) => {
  try {
    const payload = await getLeaderboardPayload();
    const target = req.params.username.toLowerCase();
    const developer = payload.developers.find(
      (d) => d.username.toLowerCase() === target || d.id.toLowerCase() === target,
    );

    if (!developer) {
      return res.status(404).json({ error: `Developer "${req.params.username}" is not registered in MERITX.` });
    }

    const rankHistory = (payload.history || [])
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

    res.json({
      developer,
      rankHistory,
      lastSynced: payload.lastSynced,
      dataMode: payload.dataMode,
      dataModeLabel: payload.dataModeLabel,
      windowDays: payload.windowDays,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/history', async (_req, res, next) => {
  try {
    const history = await loadHistory();
    res.json({
      snapshots: history,
      count: history.length,
    });
  } catch (err) {
    next(err);
  }
});

app.post('/api/sync', async (req, res, next) => {
  try {
    const force = Boolean(req.body?.force);
    const payload = await syncAll({ force });
    res.json({
      ...payload,
      formula: SCORING_METADATA,
    });
  } catch (err) {
    next(err);
  }
});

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

app.listen(CONFIG.port, () => {
  console.log(`MERITX API listening on http://localhost:${CONFIG.port}`);
  console.log(`Data mode: ${CONFIG.githubToken ? 'GitHub GraphQL (token configured)' : 'GitHub Public REST API'}`);
});
