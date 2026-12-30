import { CONFIG, REGISTERED_DEVELOPERS } from './config.js';
import { fetchAllDevelopers } from './github.js';
import { rankDevelopers, buildDashboardAggregates } from './scoring.js';
import { loadCache, saveCache, loadHistory, appendHistorySnapshot, getPreviousRanksMap } from './store.js';

let activeSyncPromise = null;

/**
 * Syncs all registered developers from GitHub, recalculates MERITX scores,
 * caches the result, and appends a ranking snapshot to history.
 */
export async function syncAll({ force = false } = {}) {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    const existingCache = await loadCache();
    const existingHistory = await loadHistory();

    if (!force && existingCache?.lastSynced) {
      const elapsed = Date.now() - new Date(existingCache.lastSynced).getTime();
      if (elapsed < CONFIG.syncCooldownMs) {
        return {
          ...existingCache,
          history: existingHistory,
          syncMeta: {
            skipped: true,
            reason: `Synced recently (${Math.ceil((CONFIG.syncCooldownMs - elapsed) / 1000)}s cooldown remaining).`,
          },
        };
      }
    }

    const previousByUsername = new Map(
      (existingCache?.developers || []).map((d) => [d.username.toLowerCase(), d]),
    );

    const { mode, results, errors, rateLimit } = await fetchAllDevelopers(REGISTERED_DEVELOPERS, {
      token: CONFIG.githubToken,
      windowDays: CONFIG.windowDays,
      previousByUsername,
    });

    const rawRecords = [];
    let freshCount = 0;

    for (const item of results) {
      if (item.ok) {
        rawRecords.push(item.record);
        freshCount += 1;
      } else {
        const cached = previousByUsername.get(item.dev.username.toLowerCase());
        if (cached) {
          rawRecords.push({
            ...cached,
            warnings: [
              ...(cached.warnings || []).filter((w) => !w.startsWith('Using cached snapshot')),
              `Using cached snapshot (${item.error})`,
            ],
          });
        }
      }
    }

    if (rawRecords.length === 0) {
      const summary = errors.map((e) => `${e.username}: ${e.message}`).join(' | ');
      const err = new Error(`Unable to fetch GitHub data for any developer. ${summary}`);
      err.status = 502;
      err.errors = errors;
      throw err;
    }

    const timestamp = new Date().toISOString();
    const tempRanked = rankDevelopers(rawRecords, getPreviousRanksMap(existingHistory));
    const history = freshCount > 0 ? await appendHistorySnapshot(tempRanked, timestamp) : existingHistory;
    const developers = rankDevelopers(rawRecords, getPreviousRanksMap(history));
    const summary = buildDashboardAggregates(developers, CONFIG.windowDays);

    const cachePayload = {
      lastSynced: freshCount > 0 ? timestamp : existingCache?.lastSynced || timestamp,
      dataMode: mode,
      dataModeLabel:
        mode === 'graphql'
          ? 'GitHub GraphQL API (Exact)'
          : 'GitHub Contribution Calendar + REST API',
      windowDays: CONFIG.windowDays,
      freshCount,
      totalRegistered: REGISTERED_DEVELOPERS.length,
      partialFailure: errors.length > 0,
      errors,
      rateLimit,
      summary,
      developers,
    };

    await saveCache(cachePayload);

    return {
      ...cachePayload,
      history,
      syncMeta: {
        skipped: false,
        freshCount,
        errorCount: errors.length,
      },
    };
  })();

  try {
    return await activeSyncPromise;
  } finally {
    activeSyncPromise = null;
  }
}

export async function getLeaderboardPayload() {
  const cache = await loadCache();
  const history = await loadHistory();

  if (cache && Array.isArray(cache.developers) && cache.developers.length > 0) {
    return {
      ...cache,
      history,
    };
  }

  return syncAll({ force: true });
}
