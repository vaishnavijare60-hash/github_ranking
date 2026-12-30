import fs from 'node:fs/promises';
import path from 'node:path';
import { CONFIG } from './config.js';

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function writeJsonAtomic(filePath, data) {
  await ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, filePath);
}

async function readJsonSafe(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function loadCache() {
  return readJsonSafe(CONFIG.cacheFile, null);
}

export async function saveCache(payload) {
  await writeJsonAtomic(CONFIG.cacheFile, payload);
}

export async function loadHistory() {
  const data = await readJsonSafe(CONFIG.historyFile, []);
  return Array.isArray(data) ? data : [];
}

export async function appendHistorySnapshot(rankedDevelopers, timestamp) {
  const history = await loadHistory();

  const snapshot = {
    timestamp,
    date: timestamp.slice(0, 10),
    entries: rankedDevelopers.map((dev) => ({
      username: dev.username,
      displayName: dev.displayName,
      rank: dev.rank,
      score: dev.score,
      commits: dev.metrics.commits,
      consistency: dev.metrics.consistency,
      activeDays: dev.metrics.activeDays,
      repositoryContributions: dev.metrics.repositoryContributions,
      pullRequests: dev.metrics.pullRequests,
      issues: dev.metrics.issues,
    })),
  };

  // Avoid duplicate back-to-back identical snapshots within 5 minutes
  const latest = history[history.length - 1];
  const latestTime = latest ? new Date(latest.timestamp).getTime() : 0;
  const currentTime = new Date(timestamp).getTime();

  const sameRankings =
    latest &&
    latest.entries.length === snapshot.entries.length &&
    latest.entries.every(
      (e, idx) =>
        e.username === snapshot.entries[idx].username &&
        e.rank === snapshot.entries[idx].rank &&
        e.score === snapshot.entries[idx].score,
    );

  if (latest && sameRankings && currentTime - latestTime < 5 * 60 * 1000) {
    history[history.length - 1] = snapshot;
  } else {
    history.push(snapshot);
  }

  const trimmed = history.slice(-CONFIG.maxHistorySnapshots);
  await writeJsonAtomic(CONFIG.historyFile, trimmed);
  return trimmed;
}

export function getPreviousRanksMap(history) {
  if (!Array.isArray(history) || history.length < 2) {
    return {};
  }
  const previous = history[history.length - 2];
  const map = {};
  for (const entry of previous.entries || []) {
    map[entry.username.toLowerCase()] = entry.rank;
  }
  return map;
}
