# 🎬 Cinemate

A movie discovery and tracking app built with React + Vite. Search any film, watch embedded trailers, save favourites, and track your viewing history — all in a cinematic dark UI.

> **This is the production/advanced version.** It uses `useCallback`, `useRef` stale closure patterns, `Promise.all` parallel fetching, and a ref-based cache guard — optimisations that required going beyond basic React knowledge. The why behind each decision is documented below.

---

## ✨ Features

- 🔍 **Live search** — 500ms debounced, fires automatically as you type
- 🔥 **Trending on load** — 8 curated films fetched in parallel on startup
- 🎬 **Shareable movie URLs** — every film has its own route (`/movie/tt0111161`)
- ▶️ **Embedded trailer player** — YouTube via TMDB, falls back to search without key
- 🎭 **Cast row** — headshot photos from TMDB, click actor → search their films
- ⭐ **Ratings bars** — IMDb, Rotten Tomatoes, Metacritic normalised to one scale
- ❤️ **Favourites** — persisted in localStorage
- 🕓 **Watch history** — auto-logged, grouped by Today / Yesterday / date
- ☀️ **Light/dark mode** — CSS custom properties, preference persisted
- 📋 **Share** — copies current URL to clipboard
- 📄 **Pagination** — OMDB server-side paging with windowed UI

---

## 🛠 Tech Stack

| Tool | Version | Why |
|---|---|---|
| React | 19 | Hooks, concurrent mode, no class components |
| Vite | 8 | ESM-native, instant HMR, replaces CRA |
| React Router | v6 | Dynamic segments, `useParams`, `NavLink` active states |
| OMDB API | — | Free, no OAuth, structured JSON, supports `&page=N` |
| TMDB API | — | Trailers, cast photos, backdrops — OMDB has none of these |
| Context API | built-in | Right scale for this app — Redux would be overkill |
| localStorage | browser | Zero-dependency persistence |
| CSS Custom Properties | — | Native, zero runtime cost, clean theme switching |

---

## 🚀 Getting Started

```bash
npm install
cp .env.example .env   # then fill in your keys
npm run dev            # http://localhost:5173
```

**Production build:**
```bash
npm run build && npm run preview
```

---

## 🔑 API Keys

```env
VITE_OMDB_KEY=your_key   # free at omdbapi.com/apikey.aspx (1,000 req/day)
VITE_TMDB_KEY=your_key   # free at themoviedb.org/settings/api
```

`VITE_` prefix is required by Vite — variables without it are excluded from the browser bundle for security. TMDB is optional — trailers fall back to YouTube search without it.

---

## 📁 Project Structure

```
src/
├── context/
│   └── AppContext.jsx       ← Global state + all API fetching
├── hooks/
│   └── useSearch.js         ← Search state, debounce, pagination, sort, filter
├── components/
│   ├── Header.jsx           ← NavLink active states, theme toggle
│   ├── MovieCard.jsx        ← Reads from context cache, stopPropagation on heart
│   ├── Pagination.jsx       ← Windowed page numbers with ellipsis
│   └── SkeletonGrid.jsx     ← CSS shimmer placeholders
└── pages/
    ├── DiscoverPage.jsx     ← Search + trending with Strict Mode guard
    ├── MovieDetailPage.jsx  ← OMDB + TMDB, trailer modal, ratings bars, share
    ├── SavedPage.jsx        ← Favourites
    └── HistoryPage.jsx      ← Watch history grouped by date
```

---

## 🏗 Architecture

**Why Context API over Redux?**
Three types of shared state exist: user data (favourites, history), server cache (OMDB details, TMDB data), and UI preferences (theme). At 20 files, a single Context with `useState` is sufficient. Redux adds actions, reducers, and selectors with no meaningful benefit here.

**Why a custom hook for search?**
`useSearch.js` owns all search state and functions. `DiscoverPage` stays focused on rendering. If search behaviour needs changing, there is one file to edit. This separation also makes the hook testable in isolation.

**Why cache API results in Context?**
`MovieCard` and `MovieDetailPage` both need full movie details. Without a shared cache, navigating to a detail page would re-fetch data already loaded for the card. Cache lookups are O(1) object property access and prevent hitting the 1,000 req/day OMDB limit.

---

## ⚙️ The Hard Parts — What Required Extra Research

Some of this code goes beyond standard beginner React. Here is an honest account of what was complex and why.

### 1. Stale Closures — the biggest headache

The original version had `detailsCache` inside `useCallback`'s dependency array in `AppContext`. Every time a movie detail loaded, the cache updated, which created a new `fetchDetails` function reference, which caused `useSearch` to re-render, which re-fetched all visible cards, which updated the cache again — an infinite loop.

The fix required understanding that `useRef` can hold a value that stays current without being a dependency:

```js
const detailsRef = useRef({});
detailsRef.current = detailsCache; // updated every render, but not a dep

const fetchDetails = useCallback(async (imdbID) => {
  if (detailsRef.current[imdbID]) return detailsRef.current[imdbID]; // reads latest
  // ...
}, [OMDB_KEY]); // stable — no detailsCache dep
```

The same pattern appears in `useSearch` for `queryRef` and `typeFilterRef` — `handlePageChange` needed to read the current query without `query` being in its dependency array (which would have caused `handleQueryChange` to recreate and reset the debounce timer mid-typing).

This pattern came from reading the React docs section *"You Might Not Need an Effect"* and studying how `useRef` interacts with closures.

### 2. React Router v6 — more than just `<Link>`

The routing setup required understanding several non-obvious behaviours:

- The `end` prop on the home `NavLink` — without it, the Discover tab stays highlighted on every page because every URL starts with `/`
- `useParams()` re-triggering `useEffect` — the detail page `useEffect([imdbID])` re-runs when you click a cast member that navigates to a different film
- Provider order in `main.jsx` — `AppProvider` must be inside `BrowserRouter` because `MovieDetailPage` uses both `useParams()` and `useApp()`

### 3. TMDB — a three-step chain, not one call

TMDB does not accept IMDB IDs directly for video or credit endpoints. The integration required:

1. `/find/{imdbID}?external_source=imdb_id` → get the TMDB id
2. `/{type}/{tmdbId}/videos` → get the trailer key
3. `/{type}/{tmdbId}/credits` → get the cast

Steps 2 and 3 are independent so they run in parallel:
```js
const [vidRes, credRes] = await Promise.all([
  fetch(`...videos...`),
  fetch(`...credits...`),
]);
```
This saved ~400ms per detail page load compared to sequential awaits.

### 4. React Strict Mode double-invocation

React 18 deliberately runs every `useEffect` twice in development to surface non-idempotent effects. This caused 16 OMDB calls on startup for 8 trending films. The fix is a `useRef` guard:

```js
const alreadyFetched = useRef(false);
useEffect(() => {
  if (alreadyFetched.current) return;
  alreadyFetched.current = true;
  loadTrending();
}, []);
```

### 5. Functional setState for concurrent cache updates

Multiple `fetchDetails` calls fire simultaneously (one per card in the grid). Using `setDetailsCache({ ...detailsCache, [id]: data })` directly closes over the stale cache from when the function was called, so each call overwrites the previous ones. The fix:

```js
setDetailsCache(prev => ({ ...prev, [imdbID]: data }));
```

The functional form always receives the most recent state, making concurrent updates safe.

---

## 🐛 Bugs Found and Fixed

| Bug | Root cause | Fix |
|---|---|---|
| Infinite re-render | `detailsCache` in `useCallback` deps | Read cache via `useRef` instead |
| Stale query in pagination | Closure over initial empty string | `queryRef.current = query` pattern |
| CSS light mode broken | Cyrillic `е` in hex value `#eeecе8` | Python script scanned for non-ASCII chars |
| 16 API calls on startup | React Strict Mode double effect | `alreadyFetched` ref guard |
| Concurrent cache overwrites | Stale closure in `setState` | Functional update `prev => ({ ...prev })` |
| Unused imports blocking build | Leftover after refactor | Removed `useEffect` and `useApp` from `App.jsx` |

---

## 💡 Key Patterns Reference

```js
// Stable callback that reads latest state without re-creating
const cacheRef = useRef({});
cacheRef.current = cache;
const fn = useCallback(() => cacheRef.current[id], []);

// Safe concurrent state updates
setState(prev => ({ ...prev, [key]: value }));

// Parallel fetches — saves time when calls are independent
const [a, b] = await Promise.all([fetchA(), fetchB()]);

// Debounce — waits for user to stop typing
const timer = useRef(null);
clearTimeout(timer.current);
timer.current = setTimeout(() => doSearch(val), 500);
```

---

## 📸 Routes

| Route | Page | Notes |
|---|---|---|
| `/` | Discover | Search + trending, Strict Mode guard on trending fetch |
| `/movie/:imdbID` | Detail | `useParams()`, cache-first fetch, TMDB enrichment |
| `/saved` | Saved | Reads from Context, clear-all via `forEach(toggleFav)` |
| `/history` | History | `Object.entries(groupedHistory)` grouped by date label |

---

*Built with React + Vite · OMDB + TMDB · No UI library · Documented for honesty, not impressiveness*
