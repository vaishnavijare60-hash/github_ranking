import type { LeaderboardPayload } from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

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

export async function fetchLeaderboard(): Promise<LeaderboardPayload> {
  const res = await fetch(`${API_BASE}/api/leaderboard`);
  return parseResponse<LeaderboardPayload>(res);
}

export async function syncLeaderboard(force = true): Promise<LeaderboardPayload> {
  const res = await fetch(`${API_BASE}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ force }),
  });
  return parseResponse<LeaderboardPayload>(res);
}
