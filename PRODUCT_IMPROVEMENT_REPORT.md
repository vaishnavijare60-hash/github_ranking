# MERITX — Product Enhancement & Professionalization Report

**Date:** December 30, 2026  
**Repository:** `https://github.com/vaishnavijare60-hash/github_ranking.git`  
**Scope:** End-to-end product enhancement preserving the existing architecture, visual identity, six registered developers, dual ranking modes (`Overall score` vs `Total commits`), and exact scoring weights (`30% / 25% / 15% / 15% / 10% / 5%`).

---

## Phase-by-Phase Delivery

### Phase 1 & 2 — Inspection & Bug Fixes
- Fixed `/api/history` so `7d`, `30d`, and `90d` rank-change availability honestly requires sufficient elapsed history (`spanDays >= 1` for `7d`, `>= 7` for `30d`, `>= 30` for `90d`) instead of treating same-day snapshots as multi-day trends.
- Fixed `buildWindowedPayload()` in `backend/src/server.js` so `mostConsistentDeveloper`, `mostActiveDeveloper`, and `recentActivity` are always populated on cached `90d` responses (fixing missing spotlight cards on Overview).
- Fixed truncated/skipped x-axis category labels on the `DeveloperCompare` chart using concise labels (`Commits`, `Consistency`, `Active days`, `Repos`, `PRs`, `Issues`) with `interval={0}`.
- Fixed TypeScript imports (`ReactNode` in `OverviewHighlights.tsx`, relative imports in `pdfReport.ts`).

### Phase 3 — Developer Profiles, Activity Timeline & Contribution Calendar
- **Developer Activity Timeline** (`frontend/src/components/ActivityTimeline.tsx` + backend parsing in `backend/src/github.js`): Captures commit push events, pull requests (including merged), issues, releases, reviews, comments, and create events with timestamps and direct GitHub repository links. Displays honest empty-state notes when GitHub REST Events history is unavailable or rate-limited.
- **Enhanced Contribution Calendar** (`frontend/src/components/ContributionHeatmap.tsx`): GitHub-style 52-week heatmap with muted-indigo intensity scale, daily hover tooltips, legend, and a new **12-month `Monthly summaries` strip** beneath the grid.
- **5-Period Commit Statistics** (`DeveloperProfile.tsx` + `scoring.js`): Clearly labelled `Lifetime Commits`, `Last 12 Months`, `Last 90 Days`, `Last 30 Days`, and `Last 7 Days` with exact UTC ranges, active days, total contributions, last synced timestamp, and data source.

### Phase 4 — Repository Explorer & Developer Comparison
- **Repository Explorer** (`#repositories`, `frontend/src/components/RepositoryExplorer.tsx`, `GET /api/repositories`): Displays all **86 owned non-fork repositories** across all six developers with owner avatar/link, description, language dot, stars, forks, last updated date, GitHub link, search, owner filter, language filter (`9` languages), sorting (`Updated`, `Stars`, `Forks`, `Name`), and pagination (`Page 1 of 8`).
- **Developer Comparison** (`#compare`, `frontend/src/components/DeveloperCompare.tsx`): Pick any two registered developers with instant swap button, head-to-head metric table with proportional balance bars (score, window & lifetime commits, consistency, active days, streak, repos, stars, PRs/merged, issues), **Category score points earned** bar chart, and **Monthly contribution overlay** line chart.

### Phase 5 — Enhanced Score Breakdown & Ranking History
- **Score Breakdown** (`DeveloperProfile.tsx`): Displays **`points earned / max points`** (e.g. `23.1 / 25`), normalized ratio, formula label (`normalized × weight`), data source, and explicit `No cohort data` badges when both raw value and cohort max are zero.
- **Ranking History** (`backend/src/server.js` `GET /api/history`, `DeveloperOverview.tsx`): Stores historical snapshots atomically, plots score trajectories, and exposes `7d` / `30d` / `90d` window toggles with honest insufficient-history reporting until snapshots span those durations.

### Phase 6 — Professional PDF Report Export
- **PDF Reports** (`frontend/src/pdfReport.ts`, using dynamically imported `jspdf` + `jspdf-autotable` — **0 kB** initial bundle impact):
  - **Cohort Leaderboard Report PDF** (`PDF` button on `#leaderboard`): Cohort summary KPIs, full standings table (including Lifetime commits, Active days, Repos, Consistency, PRs/Merged, Score), 6-category score breakdowns (`earned / max`), data source, and generation timestamp.
  - **Individual Developer Profile PDF** (`PDF report` button on `#developers/:username`): Profile header & ranks, overview counts, all 5 commit periods, weighted score breakdown (`earned / max`), top owned repositories, data source, and generation timestamp.

### Phase 7 — Performance & Responsiveness
- **Lazy-loaded charts** (`ActivityChart`, `DeveloperOverview`, `AnalyticsCharts`) with skeleton fallbacks.
- **Lazy-loaded views** (`DevelopersGrid`, `DeveloperProfile`, `RepositoryExplorer`, `DeveloperCompare`, `MethodologyView`).
- **Lazy-loaded PDF libraries** (`jspdf`, `jspdf-autotable`, `html2canvas`, `purify`) fetched only when clicking Export PDF.
- **Backend & frontend caching + request deduplication** (`30s` TTL memory cache + in-flight dedup map + `Cache-Control` headers).
- **Production Bundle Sizes:**
  - `index.js`: **`262.55 kB`** (gzip **`78.82 kB`** — down **63%** from original `717.41 kB`)
  - `ActivityChart.js`: `5.04 kB` · `AnalyticsCharts.js`: `5.40 kB` · `DeveloperOverview.js`: `8.17 kB`
  - `RepositoryExplorer.js`: `7.23 kB` · `DeveloperCompare.js`: `9.29 kB` · `DeveloperProfile.js`: `24.94 kB`
  - `charts.js` (Recharts): `422.44 kB` (cached separately)

### Phase 8 — Testing & Verification
- **Backend unit tests:** 6/6 passing (`npm test`).
- **API checks:** `/api/repositories` (`86` owned repos, filtering by `FreakyAdy` + `Python` returned `12`), `/api/history` (honest `spanDays=0` reporting across `4` snapshots), `/api/leaderboard`, and all 6 `/api/developers/:username` endpoints verified.
- **Browser verification (`http://localhost:5174/`):** Verified Overview, Leaderboard (`CSV` + `PDF`), Developers, Repository Explorer (`86` repos, owner filter, sort by stars), Developer Compare (swap, table, both charts), Developer Profile (`5` period boxes, heatmap + monthly summaries, `earned / max` breakdown, PDF button, timeline), 0 console errors, and 0 broken images.

---

## Known Limitations & Incomplete Items (Honest Disclosure)

1. **Recent public event timeline currently shows `0 events`:** The last full sync happened while GitHub's unauthenticated REST core quota was exhausted (`0/60`), so the newly added `recentActivity[]` event array was not yet populated for the 6 cached profiles. Clicking **Sync** once the hourly quota resets (or setting `GITHUB_TOKEN` in `backend/.env`) will populate real commit/PR/issue timeline events automatically with no code changes.
2. **Multi-day `7d / 30d / 90d` rank deltas need time to accumulate:** Four snapshots have been recorded today (`spanDays = 0`). Once scheduled/manual syncs run across future days, `7d`, `30d`, and `90d` rank deltas will automatically activate without fabricating past history.
3. **Unauthenticated per-type commits vs. GraphQL:** In REST mode without `GITHUB_TOKEN`, exact PR/issue counts are fetched over the 90-day window and subtracted from the GitHub contribution calendar. Setting `GITHUB_TOKEN` enables exact GraphQL `contributionsCollection` queries across every period.
