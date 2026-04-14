# 🎬 Cinemate — Advanced Developer Guide

> **Version:** Production / Advanced (optimised code)
> **Stack:** React 19 · Vite · React Router v6 · OMDB API · TMDB API
> **Who this is for:** Intermediate–advanced React developers, or beginners who want to understand production patterns

---

## Table of Contents

1. [What This App Does](#what-this-app-does)
2. [Why We Needed Outside Help for Some Features](#why-we-needed-outside-help-for-some-features)
3. [Tech Stack and Why Each Tool Was Chosen](#tech-stack-and-why-each-tool-was-chosen)
4. [Project Structure](#project-structure)
5. [How to Run](#how-to-run)
6. [API Keys Setup](#api-keys-setup)
7. [Architecture Decisions](#architecture-decisions)
8. [File-by-File Deep Dive](#file-by-file-deep-dive)
   - [main.jsx](#mainjsx)
   - [App.jsx](#appjsx)
   - [AppContext.jsx](#appcontextjsx)
   - [useSearch.js](#usesearchjs)
   - [Header.jsx](#headerjsx)
   - [MovieCard.jsx](#moviecardjsx)
   - [SkeletonGrid.jsx](#skeletongridjsx)
   - [Pagination.jsx](#paginationjsx)
   - [DiscoverPage.jsx](#discoverpagejsx)
   - [MovieDetailPage.jsx](#moviedetailpagejsx)
   - [SavedPage.jsx](#savedpagejsx)
   - [HistoryPage.jsx](#historypagejsx)
9. [Advanced Patterns Explained](#advanced-patterns-explained)
10. [Bugs We Fixed and Why They Happened](#bugs-we-fixed-and-why-they-happened)
11. [Features Breakdown](#features-breakdown)

---

## What This App Does

Cinemate is a movie discovery and tracking application. Users can:

- **Search** any movie or TV series — results appear live with a 500ms debounce
- **View trending films** loaded from a curated list of IMDB IDs on startup
- **Open full detail pages** at shareable URLs like `/movie/tt0111161`
- **Watch trailers** embedded directly via the TMDB YouTube integration
- **View cast** with headshot photos from TMDB, each linking to an actor search
- **See ratings bars** showing IMDb, Rotten Tomatoes, and Metacritic scores side by side
- **Save favourites** — persisted in localStorage, accessible on the Saved tab
- **Track watch history** — auto-logged, grouped by date, persisted in localStorage
- **Toggle light/dark mode** — saved to localStorage, applied via CSS custom properties
- **Share film URLs** — copies the current page URL to clipboard
- **Paginate** through results using OMDB's `&page=N` parameter

---

## Why We Needed Outside Help for Some Features

This project started as a basic React app with a search input and a list of cards. Several features required knowledge beyond core React — here is an honest breakdown of what was complex enough that referencing documentation, examples, or AI assistance was necessary and normal.

### React Router v6 — Shareable URLs

The original app had no routing at all. Adding URL-based navigation required understanding:

- How `BrowserRouter`, `Routes`, and `Route` nest together
- How `useParams()` extracts `:imdbID` from the URL
- How `useNavigate()` programmatically navigates (for the back button)
- How `NavLink`'s `className` prop accepts a function receiving `{ isActive }`
- The `end` prop on the home route (without it, `/` matches every route)

React Router's own documentation (reactrouter.com) was the primary reference here. The concepts of nested routes and dynamic segments are not intuitive without reading examples.

### TMDB API — Three-Step Enrichment Chain

TMDB does not accept IMDB IDs directly for video/credit lookups. The integration required a three-step chain:

1. `/find/{imdbID}?external_source=imdb_id` — resolves the IMDB id to a TMDB id
2. `/{type}/{tmdbId}/videos` — gets the trailer list
3. `/{type}/{tmdbId}/credits` — gets the cast

Understanding the TMDB API documentation (developers.themoviedb.org) was essential for knowing this chain existed, which endpoint to hit first, and how `movie_results` vs `tv_results` differ in the `/find` response.

### Stale Closure Bug — useCallback + useRef Pattern

This was the most technically complex problem in the project and required research into how React's hook dependency system works under the hood.

**The problem:** When `useCallback` wraps a function and `detailsCache` is in the dependency array, React creates a new function reference every time the cache updates. This new reference causes `useSearch` to re-render, which causes `DiscoverPage` to re-render, which calls `fetchDetails` for every visible card again — creating an infinite loop.

The solution (reading `detailsCache` via a `useRef` that stays current without being in the dependency array) came from the React documentation on "You Might Not Need an Effect" and the `useRef` documentation, plus community examples on this specific pattern.

### React Strict Mode Double-Invocation

In development, React 18+ deliberately runs every `useEffect` callback twice to help catch side effects that are not properly cleaned up. This caused the trending section to fire 16 API calls instead of 8.

Understanding that this is intentional, and that the correct fix is a ref guard (`alreadyFetched.current`), required reading the React 18 upgrade guide and Strict Mode documentation — not something a beginner would know to look for.

### Promise.all for Parallel Fetching

Fetching 8 trending movies sequentially (one after the other) would take ~4 seconds. Fetching them in parallel with `Promise.all` takes the time of one fetch (~500ms). This pattern comes from the MDN documentation on Promises and is standard in any production JavaScript codebase.

---

## Tech Stack and Why Each Tool Was Chosen

| Tool | Version | Reason |
|---|---|---|
| **React** | 19 | Component-based UI, hooks API, ecosystem maturity |
| **Vite** | 8 | 10-100x faster dev server than Create React App, native ESM, instant HMR |
| **React Router** | 6 | De-facto standard for React routing, v6 has cleaner nested route API |
| **OMDB API** | — | Free, stable, no OAuth needed, returns structured JSON |
| **TMDB API** | — | Best free source for trailers, cast photos, and backdrops |
| **Context API** | built-in | No external dependency needed for this scale; Redux would be overkill |
| **localStorage** | browser built-in | Zero dependency persistence for user preferences and history |
| **CSS Custom Properties** | — | Native browser support, no runtime cost, powers theme switching |
| **ESLint 9** | 9 | Catches unused variables, missing deps, and React-specific anti-patterns |

---

## Project Structure

```
cinemate/
│
├── public/
│   └── favicon.svg              ← SVG icon rendered in browser tab
│
├── src/
│   ├── context/
│   │   └── AppContext.jsx        ← Global state: favorites, history, caches, theme, API keys
│   │
│   ├── hooks/
│   │   └── useSearch.js          ← Custom hook: search state, debounce, pagination, sort, filter
│   │
│   ├── components/               ← Stateless-ish reusable UI components
│   │   ├── Header.jsx            ← Sticky nav, NavLink active states, theme toggle
│   │   ├── MovieCard.jsx         ← Single card; reads from context cache, navigates on click
│   │   ├── Pagination.jsx        ← Windowed page number controls with ellipsis
│   │   └── SkeletonGrid.jsx      ← CSS shimmer placeholder grid
│   │
│   ├── pages/                    ← Route-level components (one per URL)
│   │   ├── DiscoverPage.jsx      ← Home: search + trending on load
│   │   ├── MovieDetailPage.jsx   ← Detail view: OMDB + TMDB data, trailer modal, cast row
│   │   ├── SavedPage.jsx         ← Favorites list
│   │   └── HistoryPage.jsx       ← Watch history grouped by date
│   │
│   ├── App.jsx                   ← Route definitions, grain overlay
│   ├── App.css                   ← All styles: design tokens, dark/light, all components
│   ├── index.css                 ← Global reset (box-sizing, body margin)
│   └── main.jsx                  ← Entry: StrictMode > BrowserRouter > AppProvider > App
│
├── .env.example                  ← Documents required env vars
├── index.html                    ← Single HTML shell, mounts #root
├── package.json                  ← Dependencies + scripts
└── eslint.config.js              ← Flat config ESLint 9 setup
```

---

## How to Run

```bash
# 1. Extract ZIP — package.json must be at root level
# 2. Install dependencies (adds react-router-dom v6)
npm install

# 3. Copy and fill in API keys
cp .env.example .env   # Windows: copy .env.example .env

# 4. Start dev server (opens at http://localhost:5173)
npm run dev

# 5. Production build
npm run build
npm run preview  # preview the built output locally
```

---

## API Keys Setup

```env
# .env
VITE_OMDB_KEY=your_omdb_key    # https://www.omdbapi.com/apikey.aspx (free)
VITE_TMDB_KEY=your_tmdb_key    # https://www.themoviedb.org/settings/api (free)
```

`VITE_` prefix is required by Vite — any env var without this prefix is not exposed to the browser bundle for security reasons.

Without `VITE_TMDB_KEY`: trailers fall back to YouTube search links. No cast photos or backdrops. All other features work normally.

---

## Architecture Decisions

### Context API over Redux

The app has three types of shared state: user data (favorites, history), server cache (OMDB details, TMDB data), and UI preferences (theme). For this scale, a single Context with `useState` is sufficient. Redux would add boilerplate (actions, reducers, selectors) with no meaningful benefit at 20 files.

### Custom Hook (useSearch) over State in Component

All search state (query, movies, page, totalResults, sortBy, typeFilter, loading, error) and all search functions (searchMovies, handleQueryChange, handleTypeChange, handlePageChange, clearSearch) live in `useSearch.js`. This keeps `DiscoverPage` focused purely on rendering. If search behaviour needs changing, there is one file to edit.

### Server Cache in Context vs Local Component State

Movie details from OMDB (ratings, genre, runtime) are needed by both `MovieCard` (to display genre tags and the rating badge) and `MovieDetailPage` (full detail view). Storing the cache in Context means navigating to a detail page does not re-fetch data already loaded for the card grid. Cache lookups are O(1) object property access.

### Client-Side Sorting

Sorting is applied client-side to the already-fetched results array. OMDB does not support server-side sorting. Client-side sorting with `Array.sort` on 10 items has negligible performance cost and provides instant feedback — no additional API calls.

---

## File-by-File Deep Dive

---

### main.jsx

The application entry point. Composes the three wrapper providers in the correct order.

```jsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AppProvider } from "./context/AppContext";
```

**Provider order matters:** `BrowserRouter` must be an ancestor of any component using routing hooks (`useNavigate`, `useParams`, `NavLink`). `AppProvider` must be inside `BrowserRouter` because `MovieDetailPage` calls both `useParams()` and `useApp()`.

```jsx
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>
);
```

`StrictMode` in React 18+ runs effects twice in development. This is intentional — it helps surface effects that are not idempotent (safe to run multiple times). The production build does not double-invoke effects.

`createRoot` is the React 18 concurrent mode API. It enables React to interrupt renders for higher-priority updates and supports features like `useTransition` if added later.

---

### App.jsx

Route configuration and persistent layout shell.

```jsx
import { Routes, Route } from "react-router-dom";
```

`Routes` replaces the old `Switch` from React Router v5. It matches only the first `Route` that matches the current URL, so order matters for overlapping patterns (none in this app, but worth noting).

```jsx
<Route path="/movie/:imdbID" element={<MovieDetailPage />} />
```

`:imdbID` is a URL parameter. React Router extracts the value and makes it available via `useParams()`. The colon is the declaration syntax; the name after it (`imdbID`) is the key returned by `useParams()`.

The `<Header />` is rendered outside `<Routes>` so it persists across all route transitions without unmounting and remounting.

---

### AppContext.jsx

The global state layer. Provides all shared state and server-fetching functions to the entire component tree.

**Why useRef for cache reading inside useCallback:**

```jsx
  const detailsRef = useRef({});
  const tmdbRef    = useRef({});
  detailsRef.current = detailsCache;
  tmdbRef.current    = tmdbCache;
```

This is the key optimisation pattern in this file. Here is why it is necessary:

When `fetchDetails` is wrapped in `useCallback`, React memoises the function — it only creates a new function reference when dependencies change. If `detailsCache` is in the dependency array, every cache update (every time a movie's details arrive) creates a new `fetchDetails` reference. This new reference propagates to `useSearch`, which re-renders `DiscoverPage`, which loops the card fetching.

The solution is to read the cache via a ref. Refs do not trigger re-renders and always hold the current value. By assigning `detailsRef.current = detailsCache` on every render, the ref stays synchronised. `fetchDetails` reads `detailsRef.current[imdbID]` instead of `detailsCache[imdbID]`, so it never needs `detailsCache` in its dependency array.

```jsx
  const fetchDetails = useCallback(async (imdbID) => {
    if (detailsRef.current[imdbID]) return detailsRef.current[imdbID];
    try {
      const res  = await fetch(`https://www.omdbapi.com/?i=${imdbID}&apikey=${OMDB_KEY}`);
      const data = await res.json();
      if (data.Response === "True") {
        setDetailsCache(prev => ({ ...prev, [imdbID]: data }));
        return data;
      }
    } catch { /* silent */ }
    return null;
  }, [OMDB_KEY]);
```

`useCallback` with `[OMDB_KEY]` means the function is only recreated if the API key changes — which only happens if the `.env` file changes (never at runtime). This stable reference prevents unnecessary re-renders of every component that consumes `fetchDetails`.

`setDetailsCache(prev => ({ ...prev, [imdbID]: data }))` is the functional update form of `setState`. This is required here because multiple `fetchDetails` calls fire in rapid succession for each card in the grid. If we used `setDetailsCache({ ...detailsCache, [imdbID]: data })` directly, we would be closing over a stale `detailsCache` and each call would overwrite the previous ones. The functional form always receives the most recent state.

**fetchTmdb — Three sequential API calls:**

```jsx
  const fetchTmdb = useCallback(async (imdbID) => {
    if (!TMDB_KEY) return null;
    if (tmdbRef.current[imdbID]) return tmdbRef.current[imdbID];
    try {
      const findRes  = await fetch(
        `https://api.themoviedb.org/3/find/${imdbID}?api_key=${TMDB_KEY}&external_source=imdb_id`
      );
      const findData = await findRes.json();
      const isMovie = findData.movie_results?.length > 0;
      const item    = isMovie ? findData.movie_results[0] : findData.tv_results?.[0];
      if (!item) return null;
```

The TMDB `/find` endpoint is the bridge between the IMDB ID space and TMDB ID space. OMDB returns IMDB IDs (`tt0111161`); TMDB's video and credits endpoints require TMDB IDs (`238`). `movie_results` and `tv_results` are separate arrays — we check `movie_results` first since films are more common.

```jsx
      const [vidRes, credRes] = await Promise.all([
        fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}/videos?api_key=${TMDB_KEY}`),
        fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}/credits?api_key=${TMDB_KEY}`),
      ]);
      const [vidData, credData] = await Promise.all([vidRes.json(), credRes.json()]);
```

Videos and credits are independent — neither depends on the other's result. `Promise.all` fires both fetches simultaneously. Array destructuring `[vidRes, credRes]` maps the results in order. A second `Promise.all` parses both response bodies in parallel. This saves approximately 300-500ms compared to sequential `await` calls.

**toggleFav — Functional state update:**

```jsx
  const toggleFav = useCallback((movie) => {
    setFavorites(prev => {
      const exists = prev.find(m => m.imdbID === movie.imdbID);
      return exists ? prev.filter(m => m.imdbID !== movie.imdbID) : [movie, ...prev];
    });
  }, []);
```

Empty dependency array `[]` means this function is created once and never recreated. It is safe because the functional update `prev => ...` always reads the latest `favorites` state — it does not close over the `favorites` variable from the render in which `toggleFav` was created.

**isFav — Why not useCallback:**

```jsx
  const isFav = useCallback((imdbID) => favorites.some(m => m.imdbID === imdbID), [favorites]);
```

`isFav` closes directly over `favorites` (not via a ref or functional update), so it must be in the dependency array. It recreates on every favorites change — but since it is a synchronous lookup that returns a boolean, this is fine. Components calling `isFav` get the correct value on every render.

---

### useSearch.js

Encapsulates all search state and logic, separating it from the rendering concerns of `DiscoverPage`.

```jsx
  const debounceRef   = useRef(null);
  const queryRef      = useRef("");
  const typeFilterRef = useRef("");
  queryRef.current      = query;
  typeFilterRef.current = typeFilter;
```

Three refs here, each serving a different purpose:

- `debounceRef` — stores the `setTimeout` ID so it can be cancelled with `clearTimeout`. Must be a ref because changing it should not trigger a re-render.
- `queryRef` and `typeFilterRef` — solve the stale closure problem in `handlePageChange` and `handleTypeChange`. These functions are wrapped in `useCallback` with `[doFetch]` as the only dependency. Without the refs, they would close over the initial values of `query` and `typeFilter` (empty strings) and never pick up the user's current input.

```jsx
  const doFetch = useCallback(async (q, pageNum, type) => {
    ...
    data.Search.forEach(m => fetchDetails(m.imdbID));
    ...
  }, [OMDB_KEY, fetchDetails]);
```

`doFetch` depends on `fetchDetails` from Context. Because `fetchDetails` is stabilised with `useCallback([OMDB_KEY])`, `doFetch` is also stable — it only recreates if the API key changes. This prevents the re-creation cascade down to `handleQueryChange` and the debounce timer.

```jsx
  const handleQueryChange = useCallback((val) => {
    setQuery(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(1);
      doFetch(val, 1, typeFilterRef.current);
    }, 500);
  }, [doFetch]);
```

The debounce implementation: on each keystroke, cancel the previous timer and start a new 500ms one. Only when the user pauses for 500ms does `doFetch` actually fire. `val` is passed directly into the timeout closure (not read from `queryRef`) because it is the current keystroke's value — already correct without needing a ref.

`typeFilterRef.current` is read inside the timeout closure because by the time it fires (500ms later), the component may have re-rendered. If we used `typeFilter` directly, the closure would capture the stale value.

```jsx
  const handleTypeChange = useCallback((type) => {
    setTypeFilter(type);
    setPage(1);
    doFetch(queryRef.current, 1, type);
  }, [doFetch]);
```

`queryRef.current` instead of `query` for the same stale closure reason. `type` is passed directly because it is the argument to this exact call.

---

### Header.jsx

```jsx
  <NavLink
    to="/"
    end
    className={({ isActive }) => `nav-tab ${isActive ? "active" : ""}`}
  >
```

`NavLink`'s `className` prop accepts a render function. React Router calls it with `{ isActive, isPending, isTransitioning }`. We only need `isActive`. The `end` prop makes the home route match only the exact path `/` — without it, React Router considers `/saved` and `/history` to also match `/` (because all URLs start with `/`), making all three tabs appear active simultaneously.

---

### MovieCard.jsx

```jsx
  const details = detailsCache[movie.imdbID];
```

Direct cache lookup. `detailsCache` updates asynchronously — `MovieCard` renders first with `details = undefined`, showing shimmer lines, then re-renders with real data when `fetchDetails` resolves and `setDetailsCache` triggers a Context update.

```jsx
  style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
```

`Math.min(index, 10)` caps the stagger at card 10 (400ms delay). Cards beyond index 10 all appear at the same 400ms delay to avoid making late-loaded cards feel broken.

```jsx
  function handleFavClick(e) {
    e.stopPropagation();
    toggleFav(movie);
  }
```

Event bubbling: a click on the heart button would normally propagate up through the DOM to the parent `.card-poster` div, triggering `handleCardClick` and navigating to the detail page. `e.stopPropagation()` stops the event at the button level.

---

### SkeletonGrid.jsx

```jsx
  {Array.from({ length: count }).map((_, i) => (
```

`Array.from({ length: count })` creates a sparse array of `count` empty slots. The `_` convention signals that the element value is intentionally unused; only `i` (the index) is used as the React `key`. The CSS animation uses `@keyframes shimmer` that pulses opacity between 0.4 and 0.8 on a 1.4s loop, creating the loading effect.

---

### Pagination.jsx

```jsx
  let start = Math.max(1, page - Math.floor(maxVisible / 2));
  let end   = Math.min(totalPages, start + maxVisible - 1);
  if (end - start < maxVisible - 1) start = Math.max(1, end - maxVisible + 1);
```

Windowed pagination algorithm. Given `maxVisible = 5` and `page = 7` of 20:
- `start = Math.max(1, 7 - 2) = 5`
- `end = Math.min(20, 5 + 4) = 9`
- Shows `[5, 6, 7, 8, 9]` with ellipsis on both sides

Edge case (page 19 of 20):
- `start = Math.max(1, 19 - 2) = 17`
- `end = Math.min(20, 17 + 4) = 20`
- `end - start = 3 < 4`, so adjust: `start = Math.max(1, 20 - 4) = 16`
- Shows `[16, 17, 18, 19, 20]`

```jsx
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);
```

`Array.from`'s second argument is a map function. This generates `[5, 6, 7, 8, 9]` by calling `start + i` for each index.

---

### DiscoverPage.jsx

```jsx
  const alreadyFetched = useRef(false);

  useEffect(() => {
    if (alreadyFetched.current) return;
    alreadyFetched.current = true;
    loadTrending();
  }, []);
```

React Strict Mode's double-invocation guard. In development, React unmounts and remounts components once to detect side effects that do not clean up properly. The standard solution is to return a cleanup function. Here, since the fetch is fire-and-forget with no subscription to close, the ref guard is the simplest correct approach.

**loadTrending — Promise.all parallel fetching:**

```jsx
    const promises = TRENDING_IDS.map(id =>
      fetch(`https://www.omdbapi.com/?i=${id}&apikey=${OMDB_KEY}`)
        .then(r => r.json())
        .catch(() => null)
    );
    const results = await Promise.all(promises);
```

8 sequential `await fetch(...)` calls would take approximately `8 × 500ms = 4s`. `Promise.all` fires all 8 simultaneously, completing in the time of the slowest single request (typically 400-700ms). Per-promise `.catch(() => null)` is essential — without it, a single failed fetch would reject the entire `Promise.all` and show no trending results.

**getSortedMovies — Immutable sort:**

```jsx
      return [...moviesWithDetails].sort((a, b) => parseInt(b.Year) - parseInt(a.Year));
```

`[...moviesWithDetails]` creates a shallow copy before sorting. `Array.prototype.sort` mutates the original array in place. Mutating state directly (even a derived array mapped from state) violates React's immutability principle and can cause subtle stale state bugs. Always spread before sorting.

---

### MovieDetailPage.jsx

```jsx
  useEffect(() => {
    window.scrollTo({ top: 0 });
    loadMovie();
  }, [imdbID]);
```

The `[imdbID]` dependency is critical. Without it, navigating from `/movie/tt0111161` to `/movie/tt0816692` would not reload the page data — React would keep the component mounted and not re-run the effect. With `[imdbID]`, any URL change triggers `loadMovie()`.

**loadMovie — Cache-first fetch:**

```jsx
    const detail = detailsCache[imdbID] || await fetchDetails(imdbID);
```

Short-circuit evaluation: if `detailsCache[imdbID]` is truthy (exists), the right side of `||` is never evaluated. This prevents an unnecessary OMDB API call when navigating to a movie whose details were already fetched for its `MovieCard`. Given the free OMDB key has a 1,000 req/day limit, cache-first fetching is important for production usage.

**getRatingBars — Multi-format normalisation:**

```jsx
      if (r.Value.includes("/10")) pct = (parseFloat(r.Value) / 10) * 100;
      else if (r.Value.includes("/100")) pct = parseFloat(r.Value);
      else if (r.Value.includes("%")) pct = parseFloat(r.Value);
```

OMDB returns ratings in three different string formats from three different sources. `parseFloat` handles both `"8.3/10"` and `"74/100"` correctly — it reads up to the first non-numeric character, so `"8.3/10"` → `8.3` and `"74/100"` → `74`. The percentage is then the width of the CSS fill bar.

**handleCopyLink — Clipboard API:**

```jsx
    navigator.clipboard.writeText(window.location.href);
```

The Clipboard API is asynchronous and returns a Promise. Here we intentionally do not `await` it — the `copied` state flips immediately for instant user feedback, and there is no meaningful error handling to add (clipboard access can fail if the page is not focused, but this is acceptable for a share button).

---

### HistoryPage.jsx

**groupByDate — Date normalisation:**

```jsx
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
```

`new Date()` with no arguments creates a Date set to the current moment. `.setDate(n)` mutates the date object to a different day while keeping the year and month. `today.getDate() - 1` gets yesterday's day number.

```jsx
      if (viewedDate.toDateString() === today.toDateString()) {
```

`Date.toDateString()` returns `"Wed Mar 26 2026"` — the date without the time. Comparing two Date objects directly with `===` compares timestamps (including milliseconds) and would never be equal. Comparing `.toDateString()` strings correctly groups all items from the same calendar day.

```jsx
  {Object.entries(groupedHistory).map(([dateLabel, items]) => (
```

`Object.entries(obj)` returns `[["Today", [...]], ["Yesterday", [...]]]`. Array destructuring in the `.map` callback pulls out `dateLabel` and `items` directly. This is the idiomatic way to iterate over an object's key-value pairs in React JSX.

---

## Advanced Patterns Explained

### The Stale Closure Problem

A "stale closure" happens when a function captures a variable from an outer scope, but by the time the function runs, that variable has changed.

```js
// Example of the problem
function Counter() {
  const [count, setCount] = useState(0);

  // This function closes over 'count' when it is created
  const logCount = useCallback(() => {
    console.log(count); // always logs 0 — stale!
  }, []); // empty deps = created once, never updated
```

In this project, the problem appeared in `useSearch`: `handlePageChange` was wrapped in `useCallback([doFetch])`, but inside it called `searchMovies(query, newPage, typeFilter)`. When the user had typed a query and changed the page, `query` and `typeFilter` were still their initial values (empty strings) because the callback was created before the user typed anything.

The fix: store the current values in refs (`queryRef.current = query`). Refs are not in the closure — they are objects whose `.current` property is read at call time, always returning the latest value.

### useRef for Non-Reactive Values

`useRef` creates a mutable container that persists for the full lifetime of the component. Unlike `useState`, updating `.current` does not trigger a re-render.

Use `useRef` when:
- You need to store a timer ID (`debounceTimer`)
- You need to read the latest value of state inside a memoised callback (`queryRef`, `detailsRef`)
- You need a "has this run" flag (`alreadyFetched`)
- You need a direct reference to a DOM element

### useCallback for Stable References

`useCallback(fn, deps)` returns a memoised version of `fn` that only changes when `deps` change. Its primary use is preventing unnecessary re-renders of child components that receive functions as props.

In this project, `fetchDetails` is in the `useSearch` hook's `doFetch` dependency array. If `fetchDetails` recreated on every render, `doFetch` would recreate, `handleQueryChange` would recreate, and the debounce timer would reset mid-typing.

### Promise.all for Parallel Async Operations

When multiple async operations are independent (neither needs the other's result to start), `Promise.all` runs them concurrently.

```js
// Sequential — total time = A + B + C
const a = await fetchA();
const b = await fetchB();
const c = await fetchC();

// Parallel — total time = max(A, B, C)
const [a, b, c] = await Promise.all([fetchA(), fetchB(), fetchC()]);
```

Used in: `loadTrending` (8 OMDB fetches), `fetchTmdb` (videos + credits).

### Functional setState Updates

When new state depends on previous state, always use the functional form:

```js
// WRONG — closes over stale state when multiple calls fire rapidly
setCache({ ...cache, [id]: data });

// CORRECT — always receives the latest state
setCache(prev => ({ ...prev, [id]: data }));
```

Used everywhere state is updated inside async functions that may overlap.

---

## Bugs We Fixed and Why They Happened

### Bug 1: Infinite Re-render Loop (detailsCache in useCallback deps)

**Root cause:** `fetchDetails` had `detailsCache` in its `useCallback` dependency array. Each movie detail that loaded updated the cache, which created a new `fetchDetails` reference, which caused `useSearch` to re-render, which re-fetched all cards, which updated the cache again.

**Fix:** Move cache reading to `detailsRef.current` inside the function. Remove `detailsCache` from the dependency array. The ref stays current without triggering the re-render cycle.

### Bug 2: Stale Closure in useSearch (query/typeFilter)

**Root cause:** `handlePageChange` and `handleTypeChange` were inside `useCallback` and read `query` and `typeFilter` directly. These were the values from the render in which `useCallback` created the function — not the current values.

**Fix:** `queryRef.current = query` and `typeFilterRef.current = typeFilter` assigned on every render. Read `queryRef.current` inside memoised callbacks instead.

### Bug 3: Cyrillic Character in CSS

**Root cause:** A copy-paste introduced a Cyrillic `е` (U+0435) into `--surface-2: #eeecе8`, making it an invalid CSS hex value. The light mode surface background silently broke.

**Fix:** Python script scanned for non-ASCII characters in the CSS file and replaced the bad line.

### Bug 4: Double Trending Fetch (React Strict Mode)

**Root cause:** React 18 Strict Mode intentionally unmounts and remounts components in development to detect non-idempotent effects. The `useEffect(loadTrending, [])` ran twice, sending 16 API calls.

**Fix:** `alreadyFetched` ref set to `true` after first invocation. Second invocation returns early.

### Bug 5: Unused imports causing ESLint errors

**Root cause:** `App.jsx` imported `useEffect` and `useApp` after theme logic was moved into `AppContext`. ESLint's `no-unused-vars` rule treats unused imports as errors (blocking the build).

**Fix:** Removed unused imports.

---

## Features Breakdown

| Feature | File | Key code | How it works |
|---|---|---|---|
| Live search | `useSearch.js` → `handleQueryChange` | `debounceTimer.current = setTimeout(...)` | 500ms debounce, fires `searchMovies` when user pauses |
| Skeleton loading | `SkeletonGrid.jsx` | CSS `@keyframes shimmer` | Shown while `loading === true`, replaced by real grid |
| Pagination | `useSearch.js` + `Pagination.jsx` | `&page=${pageNum}` in URL | OMDB server-side paging, windowed UI component |
| Sort & filter | `DiscoverPage.jsx` → `getSortedMovies` | `[...arr].sort(compareFn)` | Client-side on fetched results, immutable sort copy |
| Trending | `DiscoverPage.jsx` → `loadTrending` | `Promise.all(promises)` | 8 parallel OMDB fetches by hardcoded IMDB ID |
| Watch history | `AppContext.jsx` → `addToHistory` | `{ ...movie, viewedAt: Date.now() }` | Called on detail page mount, 30-item cap, localStorage |
| Favourites | `AppContext.jsx` → `toggleFav` / `isFav` | Functional `setFavorites(prev => ...)` | Toggle on heart click, persisted in localStorage |
| Shareable URLs | React Router `<Route path="/movie/:imdbID">` | `useParams()` | Each movie has its own URL, back button works |
| TMDB trailers | `AppContext.jsx` → `fetchTmdb` | 3-step chain with `Promise.all` for step 2+3 | Embedded iframe or YouTube fallback |
| Ratings bars | `MovieDetailPage.jsx` → `getRatingBars` | String format normalisation | OMDB `Ratings[]` parsed to `%` for CSS fill width |
| Light/dark mode | `AppContext.jsx` → `toggleTheme` | `document.documentElement.setAttribute("data-theme", ...)` | CSS variables switch on `[data-theme="light"]` selector |
| Share button | `MovieDetailPage.jsx` → `handleCopyLink` | `navigator.clipboard.writeText(window.location.href)` | Clipboard API, 2s visual feedback state |
| API cache | `AppContext.jsx` | `detailsRef.current[imdbID]` check | Cache-first: return stored data before hitting API |
