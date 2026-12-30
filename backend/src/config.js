import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const REGISTERED_DEVELOPERS = Object.freeze([
  { id: 'prajwal', displayName: 'Prajwal', username: 'prajwal782007' },
  { id: 'aditya', displayName: 'Aditya', username: 'FreakyAdy' },
  { id: 'shreeshant', displayName: 'Shreeshant', username: 'ShreeshantXD' },
  { id: 'krushna', displayName: 'Krushna', username: 'krushnasaruk' },
  { id: 'swanand', displayName: 'Swanand', username: 'SwanandD1929' },
  { id: 'nissim', displayName: 'Nissim', username: 'Nissim067' },
]);

export const SCORING_WEIGHTS = Object.freeze({
  commits: 0.30,
  consistency: 0.25,
  activeDays: 0.15,
  repositoryContributions: 0.15,
  pullRequests: 0.10,
  issues: 0.05,
});

export const SCORING_METADATA = Object.freeze([
  {
    key: 'commits',
    label: 'Commits',
    weight: 0.30,
    percentage: 30,
    description: 'Total recorded commit activity normalized against the top contributor in the cohort.',
  },
  {
    key: 'consistency',
    label: 'Contribution consistency',
    weight: 0.25,
    percentage: 25,
    description: 'Measures steady weekly cadence, active-week ratio, and longest sustained streak across the window.',
  },
  {
    key: 'activeDays',
    label: 'Active days',
    weight: 0.15,
    percentage: 15,
    description: 'Distinct calendar days with at least one recorded GitHub contribution.',
  },
  {
    key: 'repositoryContributions',
    label: 'Repository contributions',
    weight: 0.15,
    percentage: 15,
    description: 'Breadth of repositories actively contributed to or maintained (owned non-fork & external repos).',
  },
  {
    key: 'pullRequests',
    label: 'Pull requests',
    weight: 0.10,
    percentage: 10,
    description: 'Pull requests authored or collaborated on across GitHub repositories.',
  },
  {
    key: 'issues',
    label: 'Issues',
    weight: 0.05,
    percentage: 5,
    description: 'Issues opened or engaged with to triage bugs, tasks, and discussions.',
  },
]);

export const CONFIG = Object.freeze({
  port: Number(process.env.PORT) || 3001,
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  githubToken: (process.env.GITHUB_TOKEN || '').trim(),
  syncCooldownMs: Math.max(0, Number(process.env.SYNC_COOLDOWN_MINUTES ?? 2)) * 60 * 1000,
  windowDays: Math.min(365, Math.max(30, Number(process.env.ANALYSIS_WINDOW_DAYS) || 90)),
  dataDir: path.resolve(__dirname, '../data'),
  cacheFile: path.resolve(__dirname, '../data/cache.json'),
  historyFile: path.resolve(__dirname, '../data/history.json'),
  maxHistorySnapshots: 90,
});
