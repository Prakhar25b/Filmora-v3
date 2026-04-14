# 🎬 Filmora v3 — Upgraded

A movie discovery and tracking app built with **React + Vite**. Search any film, watch trailers, save favourites, and track your viewing history — all in a cinematic dark/light UI.

> **Upgrade from v2:** Same features, completely optimised internals. This version fixes stale closure bugs, eliminates unnecessary re-renders using `useCallback`, parallelises TMDB API calls with `Promise.all`, and tightens up every file. The app is faster, more correct, and production-grade.

[🔗 Live Demo](https://prakhar25b.github.io/Filmora-v3/) , [🔗 Vercel]()

---
## ✨ Features

- 🔍 **Live search** — results appear as you type (500ms debounce)
- 🔥 **Trending on load** — 8 curated films shown on the home screen
- 🎬 **Movie detail pages** — each film has its own shareable URL (`/movie/tt0111161`)
- ▶️ **Trailer player** — embedded YouTube trailer via TMDB (falls back to YouTube search)
- 🎭 **Cast row** — headshot photos from TMDB, click an actor to search their films
- ⭐ **Multi-source ratings** — IMDb, Rotten Tomatoes, and Metacritic as visual bars
- ❤️ **Favourites** — saved to `localStorage`, persist across sessions
- 🕓 **Watch history** — auto-logged on every movie opened, grouped by date
- ☀️ **Light/dark mode** — toggle button in header, preference remembered
- 📋 **Share button** — copies the movie URL to clipboard
- 🔢 **Pagination** — navigate all pages of search results
- 🧩 **Filter + sort** — by type, rating, year, or title

---

## 🆕 What's New vs v2

This version introduces **no new features** — it is a targeted performance and correctness upgrade.

| Area | v2 | v3 |
|---|---|---|
| Context functions | Plain `function` declarations | Wrapped in `useCallback` — stable references, no wasted re-renders |
| Cache reads in async functions | Read from stale state snapshot | Read from `useRef` — always current, no stale closure bugs |
| TMDB API calls (videos + credits) | Sequential: fetch videos, then fetch credits | Parallel: both fetched simultaneously with `Promise.all` |
| `localStorage` parsing | Unguarded `JSON.parse` — crashes on corrupt data | Wrapped in `try/catch` — silently recovers |
| `createContext` | `createContext()` — default is `undefined` | `createContext(null)` — explicit, easier to debug |
| `fav` state in MovieDetailPage | Computed inside the render (after load) | Computed at the top level with `movie ? isFav(...) : false` |
| Code style | Verbose, lots of blank lines and comments | Compact, consistent — easier to scan at a glance |

---

## 🛠 Tech Stack

| Tool | Purpose |
|---|---|
| React 19 | UI and component state |
| Vite 8 | Dev server and bundler |
| React Router v6 | Multi-page routing |
| OMDB API | Movie search, details, ratings, plot |
| TMDB API | Trailers, cast photos, backdrop images |
| localStorage | Persist favourites, history, and theme |
| CSS Custom Properties | Light/dark theme switching |

---

## 🚀 Getting Started

**1. Clone the repo**
```bash
git clone https://github.com/YOUR_USERNAME/filmora-v3.git
cd filmora-v3
```

**2. Install dependencies**
```bash
npm install
```

**3. Add your API keys**
```bash
cp .env.example .env
```
Open `.env` and fill in:
```
VITE_OMDB_KEY=your_omdb_key_here
VITE_TMDB_KEY=your_tmdb_key_here   # optional
```

**4. Start the dev server**
```bash
npm run dev
# Opens at http://localhost:5173
```

---

## 🔑 API Keys

### OMDB (required)
Free at [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx) — 1,000 requests/day.

### TMDB (optional but recommended)
Free at [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api).
Without it: trailer button links to YouTube search, no cast photos or backdrops.

---

## 📁 Project Structure

```
src/
├── App.jsx                      ← Router only
├── context/
│   └── AppContext.jsx            ← Global state with useCallback + useRef optimisations
├── hooks/
│   └── useSearch.js              ← Search logic — useCallback + stale-closure-safe refs
├── components/
│   ├── Header.jsx                ← Nav bar with theme toggle and badge counts
│   ├── MovieCard.jsx             ← Individual card in the grid
│   ├── Pagination.jsx            ← Page number controls
│   └── SkeletonGrid.jsx          ← Loading placeholders
└── pages/
    ├── DiscoverPage.jsx          ← Home: search + trending
    ├── MovieDetailPage.jsx       ← Full detail: trailer, cast, ratings, share
    ├── SavedPage.jsx             ← Favourites
    └── HistoryPage.jsx           ← Watch history grouped by date
```

---

## 🏗 Key Optimisations

**`useCallback` on all context functions**
Functions like `fetchDetails`, `toggleFav`, `addToHistory`, and `toggleTheme` are wrapped in `useCallback`. This means their reference stays the same across re-renders. Without this, every context update creates new function references, causing unnecessary re-renders in every child that reads from context.

**`useRef` for stale-closure-safe cache reads**
In async functions, reading from `useState` can return an old (stale) value captured at the time the function was created. v3 mirrors both `detailsCache` and `tmdbCache` into refs (`detailsRef`, `tmdbRef`) and reads from the ref inside async callbacks — guaranteeing the latest value is always used.

**`Promise.all` for TMDB calls**
In v2, fetching TMDB data for a movie made two sequential requests: videos, then credits. v3 fires both requests simultaneously and awaits both together — cutting the TMDB fetch time roughly in half.

**`try/catch` around localStorage parsing**
If `localStorage` contains corrupted data (e.g. from a browser extension or a previous bug), unguarded `JSON.parse` throws and crashes the app on startup. v3 wraps the entire load block in `try/catch` so the app silently falls back to empty defaults.

**`createContext(null)` instead of `createContext()`**
A minor but meaningful change: passing `null` as the default value makes it explicit that the context has no value outside of a `Provider`. If a component accidentally calls `useApp()` outside the provider tree, it gets a clear `null` (and will crash visibly) rather than `undefined` silently propagating.

---

## 📸 Pages

| Route | Page | What's on it |
|---|---|---|
| `/` | Discover | Search bar, filters, sort, trending grid |
| `/movie/:imdbID` | Detail | Poster, plot, ratings bars, cast, trailer, share |
| `/saved` | Saved | All hearted films |
| `/history` | History | Recently viewed, grouped by date |

---

## 📦 Build & Deploy

```bash
npm run build    # outputs to dist/
npm run preview  # preview the production build locally
```

For GitHub Pages, add to `package.json`:
```json
"homepage": "https://YOUR_USERNAME.github.io/filmora-v3",
"scripts": {
  "predeploy": "npm run build",
  "deploy": "gh-pages -d dist"
}
```
Then: `npm run deploy`.

---

*Built with React + Vite · OMDB + TMDB APIs · No UI library — custom CSS only*
