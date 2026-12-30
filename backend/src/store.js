import fs from 'node:fs/promises';
import path from 'node:path';
import { CONFIG } from './config.js';

// In-memory fallback for read-only serverless environments (e.g., Vercel Functions)
let memoryCache = null;
let memoryHistory = null;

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
  if (memoryCache) return memoryCache;
  const fromDisk = await readJsonSafe(CONFIG.cacheFile, null);
  if (fromDisk) memoryCache = fromDisk;
  return fromDisk;
}

export async function saveCache(payload) {
  memoryCache = payload;
  try {
    await writeJsonAtomic(CONFIG.cacheFile, payload);
  } catch {
    // Serverless filesystem may be read-only; keep updated payload in memory
  }
}

export async function loadHistory() {
  if (memoryHistory) return memoryHistory;
  const data = await readJsonSafe(CONFIG.historyFile, []);
  const list = Array.isArray(data) ? data : [];
  memoryHistory = list;
  return list;
}

export async function appendHistorySnapshot(rankedDevelopers, timestamp) {
  const history = [...(await loadHistory())];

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
  memoryHistory = trimmed;
  try {
    await writeJsonAtomic(CONFIG.historyFile, trimmed);
  } catch {
    // Serverless filesystem may be read-only; keep updated history in memory
  }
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
