import type {
  DeveloperDetailResponse,
  HistoryResponse,
  LeaderboardPayload,
  RepositoryExplorerResponse,
  TimeWindow,
} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const CACHE_TTL_MS = 30 * 1000;

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

async function parseResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // ignore json parse errors
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

async function cachedFetch<T>(key: string, url: string, force = false): Promise<T> {
  if (!force) {
    const existing = responseCache.get(key) as CacheEntry<T> | undefined;
    if (existing && Date.now() - existing.fetchedAt < CACHE_TTL_MS) {
      return existing.data;
    }
    const pending = inFlightRequests.get(key) as Promise<T> | undefined;
    if (pending) {
      return pending;
    }
  }

  const request = fetch(url)
    .then((res) => parseResponse<T>(res))
    .then((data) => {
      responseCache.set(key, { data, fetchedAt: Date.now() });
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, request);
  return request;
}

export function clearApiCache(): void {
  responseCache.clear();
}

export async function fetchLeaderboard(
  windowDays: TimeWindow = 90,
  force = false,
): Promise<LeaderboardPayload> {
  return cachedFetch<LeaderboardPayload>(
    `leaderboard:${windowDays}`,
    `${API_BASE}/api/leaderboard?window=${windowDays}`,
    force,
  );
}

export async function fetchDeveloperDetail(
  username: string,
  windowDays: TimeWindow = 90,
  repoPage = 1,
  repoLimit = 10,
): Promise<DeveloperDetailResponse> {
  const key = `dev:${username.toLowerCase()}:${windowDays}:${repoPage}:${repoLimit}`;
  return cachedFetch<DeveloperDetailResponse>(
    key,
    `${API_BASE}/api/developers/${encodeURIComponent(username)}?window=${windowDays}&repoPage=${repoPage}&repoLimit=${repoLimit}`,
  );
}

export async function fetchRepositories(params: {
  owner?: string;
  language?: string;
  search?: string;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<RepositoryExplorerResponse> {
  const qs = new URLSearchParams();
  if (params.owner && params.owner !== 'all') qs.set('owner', params.owner);
  if (params.language && params.language !== 'all') qs.set('language', params.language);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return cachedFetch<RepositoryExplorerResponse>(
    `repos:${query}`,
    `${API_BASE}/api/repositories${query ? `?${query}` : ''}`,
  );
}

export async function fetchHistory(): Promise<HistoryResponse> {
  return cachedFetch<HistoryResponse>('history', `${API_BASE}/api/history`);
}

export async function syncLeaderboard(force = true): Promise<LeaderboardPayload> {
  const res = await fetch(`${API_BASE}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ force }),
  });
  const data = await parseResponse<LeaderboardPayload>(res);
  clearApiCache();
  responseCache.set(`leaderboard:${data.windowDays || 90}`, {
    data,
    fetchedAt: Date.now(),
  });
  return data;
}
