# MERITX — Developer Analytics & GitHub Ranking

MERITX is a clean, data-focused developer analytics platform that tracks, scores, and ranks six registered GitHub developers using a transparent weighted scoring formula.

Designed with a restrained, high-signal visual identity inspired by Linear, Vercel, GitHub, Stripe Dashboard, and Raycast — featuring warm off-white light mode (`#F8F9FB`), charcoal dark mode, muted indigo accents (`#5965A8`), subtle hairline borders, tabular numerals, and gold/silver/bronze indicators for the top three ranks.

---

## Features

- **Real GitHub integration** with live developer avatars, profile metadata, repositories, languages, stars, commits, pull requests, and issues.
- **Dual API mode:**
  - **Public REST API** (default, zero configuration required)
  - **GitHub GraphQL API** (optional `GITHUB_TOKEN` for exact 90-day contribution calendars and higher rate limits)
- **Transparent 6-factor scoring breakdown** — click any developer row to open the score breakdown drawer showing raw metrics, cohort normalization, weights, and exact weighted points.
- **Interactive dashboard:**
  - Top header with navigation, theme toggle, live `Last synced` timestamp, and manual sync button
  - Four compact summary KPI cards
  - Sortable, searchable leaderboard centerpiece (with optional expanded 6-factor columns and CSV export)
  - Contribution activity chart (Weekly / Daily, All activity / Commits)
  - Developer score vs. consistency comparison, repository language distribution, and historical snapshot trajectory chart
- **Dedicated views:** Overview, Leaderboard, Developers directory, and Scoring Methodology
- **Atomic disk caching & history snapshots** (`backend/data/`) for fast page loads and rank-change tracking over time
- **Resilient UX:** skeleton loading states, light/dark mode persisted in `localStorage`, error states, rate-limit warnings, and responsive layouts

---

## Registered Developers

| # | Developer | GitHub Username |
| - | --------- | --------------- |
| 1 | Prajwal   | [`prajwal782007`](https://github.com/prajwal782007) |
| 2 | Aditya    | [`FreakyAdy`](https://github.com/FreakyAdy) |
| 3 | Shreeshant | [`ShreeshantXD`](https://github.com/ShreeshantXD) |
| 4 | Krushna   | [`krushnasaruk`](https://github.com/krushnasaruk) |
| 5 | Swanand   | [`SwanandD1929`](https://github.com/SwanandD1929) |
| 6 | Nissim    | [`Nissim067`](https://github.com/Nissim067) |

---

## MERITX Scoring Formula

Scores are calculated on a **0–100** scale across six weighted factors:

| Factor | Weight | How it is computed |
| ------ | ------ | ------------------ |
| **Commits** | **30%** | Total recorded commit activity normalized against the cohort maximum |
| **Contribution consistency** | **25%** | Intrinsic 0–100 cadence score: active-week coverage (50%) + weekly evenness (30%) + longest streak resilience (20%) |
| **Active days** | **15%** | Distinct days with recorded activity normalized against the cohort maximum |
| **Repository contributions** | **15%** | Distinct active/contributed repositories normalized against the cohort maximum |
| **Pull requests** | **10%** | Pull requests authored normalized against the cohort maximum |
| **Issues** | **5%** | Issues opened normalized against the cohort maximum |

Deterministic tie-breakers: `commits` → `consistency` → `activeDays` → `repositoryContributions` → alphabetical `username`.

---

## Project Structure

```text
MeritX/
├── backend/
│   ├── data/                # Cached GitHub snapshot & historical ranking log
│   ├── src/
│   │   ├── config.js        # Registered developers, scoring weights, env config
│   │   ├── github.js        # GitHub REST & GraphQL API client
│   │   ├── run-sync.js      # CLI script to run a live GitHub sync
│   │   ├── scoring.js       # Deterministic consistency, normalization & ranking engine
│   │   ├── server.js        # Express REST API server
│   │   ├── store.js         # Atomic JSON cache & history persistence
│   │   └── sync.js          # Concurrency-safe sync orchestration
│   ├── test/
│   │   └── scoring.test.js  # Unit tests for scoring & ranking logic
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Header, KpiCards, LeaderboardTable, Charts, Drawer, etc.
│   │   ├── api.ts           # Typed backend API client
│   │   ├── App.tsx          # Main app shell & state management
│   │   ├── index.css        # Design tokens (light & dark mode themes)
│   │   ├── types.ts         # TypeScript interfaces
│   │   └── utils.ts         # Formatting, CSV export, muted language palette
│   ├── .env.example
│   ├── index.html
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── package.json
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** `>= 20.0.0` (tested on Node `v24`)
- **npm** (included with Node.js)

---

## Setup & Execution

### 1. Clone the repository

```bash
git clone https://github.com/vaishnavijare60-hash/github_ranking.git
cd github_ranking
```

### 2. Backend setup

```bash
cd backend
npm install
```

*(Optional but recommended for exact 90-day contribution calendars and higher API limits)*:

Copy `.env.example` to `.env` and add a GitHub Personal Access Token (classic `read:user` / `public_repo`, or fine-grained read-only):

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173
GITHUB_TOKEN=your_github_token_here
SYNC_COOLDOWN_MINUTES=2
ANALYSIS_WINDOW_DAYS=90
```

Run tests:

```bash
npm test
```

Run a manual GitHub sync from CLI (optional — the backend already ships with a synced baseline cache and also syncs via API):

```bash
npm run sync
```

Start the backend API server (runs on `http://localhost:3001`):

```bash
npm run dev
# or for production:
npm start
```

### 3. Frontend setup

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. The Vite dev server proxies `/api` requests directly to `http://localhost:3001`.

To build the frontend for production:

```bash
npm run build
npm run preview
```

> **Windows PowerShell note:** If script execution policy blocks `npm`, use `npm.cmd` (e.g., `npm.cmd install`, `npm.cmd run dev`).

---

## Backend API Reference

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| `GET`  | `/api/health` | Service status, active API mode (`rest` / `graphql`), last sync & rate limit |
| `GET`  | `/api/formula` | MERITX scoring weights, factor definitions, and normalization rules |
| `GET`  | `/api/leaderboard` | Ranked leaderboard, score breakdowns, KPI summary, chart series, and history (supports `?sort=` & `?order=`) |
| `GET`  | `/api/developers/:username` | Single developer profile, formula breakdown, repositories, and rank history |
| `GET`  | `/api/history` | All persisted historical ranking snapshots |
| `POST` | `/api/sync` | Re-sync all 6 developers live from GitHub API and record a new snapshot |

---

## Notes on Data Accuracy

- **Why not `/events/public` alone?** GitHub's REST `/users/:username/events/public` endpoint omits `payload.commits` and `payload.size` on `PushEvent` payloads and only covers a short window of public events.
- **How MERITX fixes it:** Without a token, MERITX fetches each developer's exact GitHub profile contribution calendar (`https://github.com/users/<username>/contributions`) across the same trailing `ANALYSIS_WINDOW_DAYS` UTC window (default 90 days), paired with paginated REST API profile/repository/event calls and PR search. Commits in the window are derived consistently as `max(0, windowContributions - windowPRs - windowIssues)`.
- **Exact GraphQL mode:** Adding `GITHUB_TOKEN` in `backend/.env` switches MERITX to GitHub's GraphQL `contributionsCollection` query for direct per-type commit, PR, issue, repository, and calendar counts with higher rate limits (5,000 req/hr).
- **Dual rankings:** The leaderboard supports dedicated **Overall score** and **Total commits** sort modes, tracking independent `scoreRank` and `commitRank` values for every developer.
