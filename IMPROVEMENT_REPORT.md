# MERITX — Improvement Report

**Date:** December 30, 2026  
**Repository:** `https://github.com/vaishnavijare60-hash/github_ranking.git`  
**Scope:** Full UX/UI refinement, dedicated developer profiles, time-filtered analytics, caching & performance optimization — preserving the existing architecture, six registered developers, and exact MERITX scoring weights (`30% / 25% / 15% / 15% / 10% / 5%`).

---

## 1. Visual Design & Palette Refinement

- Refined design tokens in `frontend/src/index.css`:
  - **Light mode:** Background `#F7F8FA`, Cards `#FFFFFF`, Primary text `#191B23`, Secondary text `#737985`, Accent `#5965A8`, Borders `#E7E9EF`.
  - **Dark mode:** Background `#14161B`, Cards `#1C1F26`, Primary text `#F5F6F8`, Muted indigo accent `#7A86C8`.
- Added restrained muted-indigo intensity tokens (`--heat-0` to `--heat-4`) for contribution heatmaps in both light and dark themes.
- Kept gold, silver, and bronze styling strictly limited to the top-3 ranking indicators — zero neon colors, zero glowing borders, zero gaming effects.

---

## 2. Overview Dashboard & KPIs

- Expanded summary metrics to all **6 requested KPI cards** (`frontend/src/components/KpiCards.tsx`):
  1. **Top developer** (compact highlight with real GitHub avatar, `#1` badge, `@handle`, score & commits — opens full profile)
  2. **Registered developers** (`6`)
  3. **Total commits** (reflects active time window + 12-month reference)
  4. **Total public repositories** (`97` total, plus active count in selected window)
  5. **Total stars** (`87` stars + forks count)
  6. **Average MERITX score** (`/ 100` + average consistency index)
- Added balanced data visualizations powered by Recharts:
  - **Monthly / Weekly / Daily activity** chart (`ActivityChart.tsx`)
  - **Developer activity overview** (Score vs. Consistency comparison + language bar)
  - **Score trajectory over time** (real persisted snapshots from `history.json`)
  - **Contribution consistency** horizontal bar chart (`AnalyticsCharts.tsx`)
  - **Language distribution** chart (`AnalyticsCharts.tsx`)
  - **Recent repository activity** feed with developer avatars, stars, forks, and last updated timestamps

---

## 3. Leaderboard & Time Filters

- Preserved independent **`Overall score`** and **`Total commits`** ranking modes (`scoreRank` and `commitRank` calculated separately on the backend).
- Added real **`7d` / `30d` / `90d` / `12m`** time filters powered by each developer's persisted full 368-day GitHub contribution calendar — zero extra GitHub API calls when switching windows.
- Live verification across windows:
  - **7d:** Overall #1 `ShreeshantXD` (`86.4`), Total Commits #1 `krushnasaruk` (`66`) — confirms dual ranking modes flip accurately when they diverge.
  - **30d:** Total Commits #1 `FreakyAdy` (`219`), #2 `ShreeshantXD` (`164`).
  - **90d:** Overall #1 & Commits #1 `FreakyAdy` (`98.1` / `1,067` commits), #2 `ShreeshantXD` (`52.3` / `489`).
  - **12m:** Total Commits #1 `FreakyAdy` (`2,453`), #2 `krushnasaruk` (`2,008`).
- Kept search, column sorting, expanded 6-factor view, CSV export (with both ranks + 90d/12m metrics), and subtle row hover effects.

---

## 4. Full Dedicated Developer Profiles

Replaced the compact slide-over drawer with a dedicated, hash-routable full-page profile view (`#developers/:username`, `frontend/src/components/DeveloperProfile.tsx`), removing dead `DeveloperDrawer.tsx`.

Every one of the **6 registered developers** (`prajwal782007`, `FreakyAdy`, `ShreeshantXD`, `krushnasaruk`, `SwanandD1929`, `Nissim067`) now includes:
- **Profile Header:** Actual GitHub avatar, display name, `@username`, cleaned bio, location, followers, direct GitHub link, `Score #X`, `Commits #Y`, and overall MERITX score.
- **8 Analytics Tiles:** Commits, Active days, Consistency, Longest streak, Public repos, Stars / Forks, **PRs / Merged PRs**, and Issues.
- **365-Day Contribution Heatmap** (`ContributionHeatmap.tsx`): GitHub-style weekly grid with month/weekday labels, hover tooltips, and muted-indigo intensity scale.
- **Monthly Activity Chart** (Recharts bar chart) + **Exact 6-Factor MERITX Score Breakdown** side by side.
- **Searchable, Sortable, Paginated Repositories Section:** Name, description, primary language dot, stars, forks, last updated date, and direct GitHub link (6 repositories per page, sortable by Stars / Updated / Forks).

| Developer | GitHub | Repos | Heatmap Days | 90d Commits | PRs / Merged | 90d Score |
| --------- | ------ | ----: | -----------: | ----------: | -----------: | --------: |
| Aditya | `@FreakyAdy` | 18 | 368 | 1,067 | 7 / 5 | 98.1 |
| Shreeshant | `@ShreeshantXD` | 5 | 368 | 489 | 5 / 1 | 52.3 |
| Krushna | `@krushnasaruk` | 31 | 368 | 161 | 2 / 2 | 36.4 |
| Prajwal | `@prajwal782007` | 16 | 368 | 52 | 0 / 0 | 21.4 |
| Swanand | `@SwanandD1929` | 9 | 368 | 17 | 0 / 0 | 15.3 |
| Nissim | `@Nissim067` | 7 | 368 | 0 | 0 / 0 | 0.0 |

---

## 5. Performance Optimizations

| Optimization | Before | After |
| ------------ | ------ | ----- |
| Initial app JS chunk (`index.js`) | `717.41 kB` (gzip `200.52 kB`, Vite warning) | **`264.88 kB` (gzip `78.65 kB`, −63%)** |
| Chart library (`recharts`) | Bundled inside main JS | Separate cached `charts.js` chunk (`422.44 kB`) |
| Icon library (`lucide-react`) | Bundled inside main JS | Separate cached `icons.js` chunk (`22.33 kB`) |
| Secondary views (`DevelopersGrid`, `DeveloperProfile`, `MethodologyView`) | Eagerly loaded | Lazy-loaded with `React.lazy` + `Suspense` |
| Backend caching & deduplication | Disk read per request | 30s in-memory TTL cache + in-flight request deduplication + `Cache-Control` headers |
| Frontend API caching & deduplication | Direct `fetch` per call | 30s keyed memory cache + in-flight request deduplication |
| Component re-renders | Unmemoized analytics blocks | `React.memo` on KPI cards, Heatmap, ActivityChart, AnalyticsCharts + `useMemo` / `useCallback` |
| GitHub API quota efficiency | Always queried PR+merged search | Skips merged-PR search when `totalPRs === 0`; full 6-dev sync uses 18/60 core calls (`42/60` remaining) |
| Repository lists | Unpaginated | Backend pagination (`?repoPage=&repoLimit=`) + client-side search/sort/pagination |

---

## 6. Verification Checklist

- [x] **Backend unit tests:** 6/6 passing (`npm test` in `backend/`) including window slicing & monthly aggregation.
- [x] **Production build:** `tsc -b && vite build` clean with zero warnings or empty chunks.
- [x] **Overview dashboard (light & dark):** All 6 KPI cards, leaderboard, and all Recharts visualizations verified.
- [x] **All 6 developer profiles:** Loaded with real GitHub avatars, 368-day heatmaps, monthly charts, score breakdowns, merged PR counts, and repositories.
- [x] **Time filters & sorting:** `7d`, `30d`, `90d`, `12m` and `Overall score` / `Total commits` modes verified.
- [x] **Live Sync button:** Executed live re-sync of all 6 developers cleanly with UI confirmation.
- [x] **Mobile responsiveness (`390×844`):** Zero horizontal page overflow; mobile tab bar scrollbar hidden.
- [x] **Runtime health:** 0 console errors, 0 failed network requests, 0 broken images.
- [x] **Scoring formula preserved:** Commits 30%, Consistency 25%, Active days 15%, Repository contributions 15%, Pull requests 10%, Issues 5%.
