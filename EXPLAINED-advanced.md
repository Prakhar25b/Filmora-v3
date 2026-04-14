# Cinemate — Complete Code Explanation (Advanced / Fixed Version)

This document explains every single line of the advanced version of Cinemate.
This version uses useCallback, useRef stale closure patterns, Promise.all, and
functional setState — patterns required to make the app work correctly at scale.
Where the code differs from the beginner version, the reason is explained in full.

---

# HOW THIS DIFFERS FROM THE BEGINNER VERSION

The features and UI are identical. The difference is in how the code is written:

| Area | Beginner version | Advanced version |
|---|---|---|
| Functions in Context | Plain `async function` | Wrapped in `useCallback` |
| Cache reading | Directly from state | Via `useRef` to avoid stale closures |
| Dependency arrays | Not needed (no useCallback) | Carefully managed |
| setState in async | `setState(newValue)` | `setState(prev => newValue)` |
| Double-effect guard | `useRef` flag | Same `useRef` flag |

All these differences exist to solve one core problem: **stale closures in memoised functions**.
This is explained in full in the AppContext section below.

---

# 1. main.jsx

Identical to the beginner version. See that document for line-by-line explanation.
The provider order (BrowserRouter → AppProvider → App) is the same and for the same reasons.

---

# 2. App.jsx

The advanced version removes two imports that were accidentally left in an earlier draft:
`useEffect` and `useApp` were imported but not used. ESLint's `no-unused-vars` rule
treats these as errors that can block a production build.

```jsx
import { Routes, Route } from "react-router-dom";
import Header          from "./components/Header";
import DiscoverPage    from "./pages/DiscoverPage";
import MovieDetailPage from "./pages/MovieDetailPage";
import SavedPage       from "./pages/SavedPage";
import HistoryPage     from "./pages/HistoryPage";
import "./App.css";
```
WHAT: Only imports what is actually used.
WHY: Clean imports = no lint errors = no broken builds. The theme logic moved into
AppContext (the `useEffect` that sets `data-theme` on the html element lives there),
so App.jsx no longer needs those hooks.

```jsx
export default function App() {
  return (
    <div className="app">
      <div className="grain" aria-hidden="true" />
      <Header />
      <Routes>
        <Route path="/"              element={<DiscoverPage />} />
        <Route path="/movie/:imdbID" element={<MovieDetailPage />} />
        <Route path="/saved"         element={<SavedPage />} />
        <Route path="/history"       element={<HistoryPage />} />
      </Routes>
    </div>
  );
}
```
Same structure as beginner version. Grain overlay, sticky Header outside Routes,
four route definitions.

---

# 3. AppContext.jsx — The Core of the Advanced Version

This file contains the most important differences from the beginner version.
Understanding why these differences exist requires understanding stale closures.

## WHAT IS A STALE CLOSURE?

When a JavaScript function is created, it "captures" the variables from its surrounding
scope. These captured values are called a "closure". The problem happens when the
function is reused across time: the function still has the OLD values it captured,
even though the original variables have since changed. This is a "stale closure".

Example:
```js
let count = 0;

const logCount = () => console.log(count); // captures count = 0
count = 5;
logCount(); // logs 0, not 5 — the function has the OLD count
```

In React, this becomes a problem with useCallback: if you wrap a function in useCallback
with an empty dependency array [], it is created ONCE and never recreated. But if that
function reads state variables, it will always see their initial values — the stale closure.

## THE SPECIFIC BUG THIS CAUSED

In an earlier version of AppContext, `fetchDetails` was written like this:

```js
// BROKEN VERSION
const fetchDetails = useCallback(async (imdbID) => {
  if (detailsCache[imdbID]) return detailsCache[imdbID]; // stale!
  // ...
  setDetailsCache({ ...detailsCache, [imdbID]: data });  // stale!
}, [detailsCache]); // adding detailsCache to deps "fixes" stale read but causes infinite loop
```

Adding `detailsCache` to the dependency array means: every time the cache updates,
a new `fetchDetails` function is created. Each new `fetchDetails` causes `useSearch`'s
`doFetch` to update (it depends on `fetchDetails`). Each new `doFetch` causes
`handleQueryChange` to update. This cascade causes a re-render, which calls `fetchDetails`
for all visible cards, which updates the cache, which starts the cycle again.
**Result: infinite render loop.**

The fix uses `useRef` to always read the latest cache without it being a dependency:

```jsx
import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
```
WHAT: Adds `useCallback` and `useRef` to the imports.
WHY: `useCallback` memoises functions (creates stable references).
`useRef` creates mutable containers that persist without causing re-renders.

```jsx
const AppContext = createContext(null);
```
WHAT: Creates a Context with `null` as the default value.
WHY: `null` instead of `undefined` is slightly more explicit — consuming components
can check `if (context === null)` to know the Provider is missing.

```jsx
export function AppProvider({ children }) {
  const [favorites,     setFavorites]     = useState([]);
  const [history,       setHistory]       = useState([]);
  const [detailsCache,  setDetailsCache]  = useState({});
  const [tmdbCache,     setTmdbCache]     = useState({});
  const [theme,         setTheme]         = useState("dark");
```
Same state declarations as beginner version. All the same initial values.

```jsx
  const detailsRef = useRef({});
  const tmdbRef    = useRef({});
  detailsRef.current = detailsCache;
  tmdbRef.current    = tmdbCache;
```
WHAT: Creates two refs that always hold the latest version of the caches.
WHY: This is THE key pattern that solves the stale closure problem.

`useRef({})` creates a ref starting with an empty object.
`detailsRef.current = detailsCache` runs on EVERY render and updates the ref to the
latest cache value. This means whenever the ref is read inside a callback, it always
has the current cache — not the stale one from when the callback was created.

Why does this not cause infinite loops? Because assigning to `.current` does NOT
trigger a re-render. `detailsRef` is not state — it is a plain mutable object.
React is unaware of changes to it, so no render cycle is triggered.

Think of it like a clipboard on a wall: the functions point to the clipboard
(the ref), and we update what is written on it every render. The functions always
read the clipboard's current contents, not what was written when they were created.

```jsx
  const OMDB_KEY = import.meta.env.VITE_OMDB_KEY || "a6d5380b";
  const TMDB_KEY = import.meta.env.VITE_TMDB_KEY || "";
```
Same as beginner. API keys from environment variables with fallbacks.

```jsx
  useEffect(() => {
    try {
      setFavorites(JSON.parse(localStorage.getItem("cm_fav"))     || []);
      setHistory  (JSON.parse(localStorage.getItem("cm_history")) || []);
      const saved = localStorage.getItem("cm_theme");
      if (saved) setTheme(saved);
    } catch { /* ignore parse errors */ }
  }, []);
```
WHAT: Loads persisted data from localStorage on mount. Wrapped in try/catch.
WHY: Identical purpose to beginner version but with an explicit `try/catch` block.
The `catch` with no variable `{ }` (instead of `catch (err)`) is valid ES2019 syntax —
called "optional catch binding". We have nothing useful to do with the error so
we silently ignore it. If localStorage data is corrupted, the app starts with defaults.

```jsx
  useEffect(() => { localStorage.setItem("cm_fav",     JSON.stringify(favorites)); }, [favorites]);
  useEffect(() => { localStorage.setItem("cm_history", JSON.stringify(history));   }, [history]);
  useEffect(() => {
    localStorage.setItem("cm_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
```
WHAT: Three separate effects, each watching one piece of state.
WHY: Same as beginner. Written inline (one line each) for compactness.
Separate effects for each concern is a React best practice — each effect has
one job and one dependency.

```jsx
  const fetchDetails = useCallback(async (imdbID) => {
    if (detailsRef.current[imdbID]) return detailsRef.current[imdbID];
```
WHAT: Memoised fetchDetails function. Reads cache via the ref.
WHY: `useCallback` wraps the function so it is only recreated when its dependencies
change. With `[OMDB_KEY]` as the only dependency, it is created once (the API key
never changes at runtime).

`detailsRef.current[imdbID]` — reads from the REF, not from `detailsCache` state.
This is the fix: the ref always has the latest cache, so the function never reads
a stale empty cache, but it also never needs `detailsCache` in its dependency array
(which would cause the infinite loop).

```jsx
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
WHAT: Makes the fetch, saves to cache using functional update, returns data.
WHY: `setDetailsCache(prev => ({ ...prev, [imdbID]: data }))` is the functional form.
This is CRITICAL when multiple fetchDetails calls run simultaneously (which they do —
one per card in the grid). Here is why:

Imagine 10 cards loading at the same time. Each fetchDetails call is async. They all
read `detailsCache` at approximately the same moment (when they were created by
useCallback — so the stale "empty cache" value). If we used
`setDetailsCache({ ...detailsCache, [imdbID]: data })` in each one, each call would
spread the same empty cache and only add its own movie. The last call to finish "wins"
and overwrites all the others. After 10 calls, only 1 movie is in the cache.

With `prev => ({ ...prev, [imdbID]: data })`, React gives each call the LATEST state
at the time it runs. Call 1 gets `{}`, spreads it, adds movie 1 → `{tt1: data1}`.
Call 2 gets `{tt1: data1}`, spreads it, adds movie 2 → `{tt1: data1, tt2: data2}`.
After 10 calls, all 10 movies are in the cache.

Dependency array `[OMDB_KEY]` — only OMDB_KEY, not detailsCache. This is safe because
we read the cache via the ref. The function only needs to be recreated if the API key changes.

```jsx
  const fetchTmdb = useCallback(async (imdbID) => {
    if (!TMDB_KEY) return null;
    if (tmdbRef.current[imdbID]) return tmdbRef.current[imdbID];
```
WHAT: Memoised TMDB fetch. Cache check via the tmdbRef.
WHY: Same ref pattern as fetchDetails. `tmdbRef.current` always has the latest TMDB cache
without needing it in the dependency array.

```jsx
    try {
      const findRes  = await fetch(
        `https://api.themoviedb.org/3/find/${imdbID}?api_key=${TMDB_KEY}&external_source=imdb_id`
      );
      const findData = await findRes.json();
      const isMovie = findData.movie_results?.length > 0;
      const item    = isMovie ? findData.movie_results[0] : findData.tv_results?.[0];
      if (!item) return null;

      const type   = isMovie ? "movie" : "tv";
      const tmdbId = item.id;
```
Same three-step TMDB chain as beginner version. Find the TMDB ID first.

```jsx
      const [vidRes, credRes] = await Promise.all([
        fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}/videos?api_key=${TMDB_KEY}`),
        fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}/credits?api_key=${TMDB_KEY}`),
      ]);
      const [vidData, credData] = await Promise.all([vidRes.json(), credRes.json()]);
```
WHAT: Fetches videos and credits in parallel using Promise.all.
WHY: These two requests are INDEPENDENT — neither needs the other's result to start.
Running them in parallel saves approximately 300-500ms compared to sequential awaits.

`const [vidRes, credRes] = await Promise.all([...])` — Promise.all returns an array
of results in the same order as the input array. Array destructuring pulls them out.

The second `Promise.all` parses both response bodies simultaneously.
Two separate `await response.json()` calls would be sequential (wait for one, then the other).
`Promise.all([vidRes.json(), credRes.json()])` runs both parsings at the same time.

This is a meaningful optimisation for user experience: the cast and trailer data appear
faster, especially on slow connections.

```jsx
      const trailer = vidData.results?.find(v => v.type === "Trailer" && v.site === "YouTube")
                   || vidData.results?.[0];
      const cast    = credData.cast?.slice(0, 8).map(c => ({
        name:      c.name,
        character: c.character,
        photo:     c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : null,
      })) || [];

      const enriched = {
        trailerKey: trailer?.key || null,
        backdrop:   item.backdrop_path ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}` : null,
        cast,
      };

      setTmdbCache(prev => ({ ...prev, [imdbID]: enriched }));
      return enriched;
    } catch { return null; }
  }, [TMDB_KEY]);
```
WHAT: Same data shaping as beginner version. Stores result using functional setState.
WHY: `setTmdbCache(prev => ({ ...prev, [imdbID]: enriched }))` — functional update.
Though TMDB fetches are not as concurrent as OMDB detail fetches (only one movie page
is open at a time), functional setState is still the correct pattern for any async context.
Dependency `[TMDB_KEY]` — stable, recreated only if the key changes.

```jsx
  const toggleFav = useCallback((movie) => {
    setFavorites(prev => {
      const exists = prev.find(m => m.imdbID === movie.imdbID);
      return exists ? prev.filter(m => m.imdbID !== movie.imdbID) : [movie, ...prev];
    });
  }, []);
```
WHAT: Memoised toggle function using functional setState.
WHY: Empty dependency array `[]` — this function never needs to be recreated.
It is safe because the functional `prev =>` form always reads the latest favorites state.
This means `toggleFav` has a completely stable reference for the app's entire lifetime.
Any component receiving `toggleFav` as a prop or from Context will never re-render
because of this function changing — it literally never changes.

Compare to beginner version:
```js
// Beginner (fine, but not memoised)
function toggleFav(movie) {
  const alreadySaved = favorites.find(m => m.imdbID === movie.imdbID);
  if (alreadySaved) {
    setFavorites(favorites.filter(...)); // closes over current favorites
  } else {
    setFavorites([movie, ...favorites]); // closes over current favorites
  }
}
```
The beginner version reads `favorites` directly from the closure, which is correct
in that context because the function is not memoised (recreated on every render with
fresh values). The advanced version uses `prev` because useCallback with `[]` means
the function is created ONCE — it cannot read `favorites` from the closure safely.

```jsx
  const isFav = useCallback((imdbID) => favorites.some(m => m.imdbID === imdbID), [favorites]);
```
WHAT: Memoised isFav function. Re-created only when favorites changes.
WHY: This function must have `favorites` in its dependency array because it reads
`favorites` directly (not via a ref). It recreates every time favorites changes —
but that is correct: if the favourites list changes, `isFav` must return new values.
The performance cost is minimal because the function is tiny.

```jsx
  const addToHistory = useCallback((movie) => {
    setHistory(prev => {
      const filtered = prev.filter(m => m.imdbID !== movie.imdbID);
      return [{ ...movie, viewedAt: Date.now() }, ...filtered].slice(0, 30);
    });
  }, []);
```
WHAT: Memoised addToHistory using functional setState with empty deps.
WHY: Same reasoning as toggleFav. Empty deps are safe because `prev` gives the latest
history. The function never changes reference — completely stable for the app's lifetime.

```jsx
  const clearHistory = useCallback(() => setHistory([]), []);
```
WHAT: Memoised clearHistory. Replaces history with an empty array.
WHY: `setHistory([])` passes a value directly (not a function). This is safe here
because the new value (`[]`) does not depend on the current state — we always want
an empty array regardless of what history currently contains.

```jsx
  const toggleTheme = useCallback(() => setTheme(t => t === "dark" ? "light" : "dark"), []);
```
WHAT: Memoised toggleTheme with functional update.
WHY: `t =>` gives the current theme. Flips it. Empty deps — stable forever.
Using functional form to be safe even though theme only changes through this function
(so stale closure would not actually cause a bug here — it is defensive style).

The Provider return and useApp hook are identical to the beginner version.

---

# 4. useSearch.js — Advanced Stale Closure Pattern

```jsx
import { useState, useRef, useCallback } from "react";
import { useApp } from "../context/AppContext";
```
WHAT: Adds `useCallback` import compared to the beginner version.
WHY: Functions in this hook are wrapped in useCallback to create stable references.

```jsx
  const debounceRef   = useRef(null);
  const queryRef      = useRef("");
  const typeFilterRef = useRef("");
  queryRef.current      = query;
  typeFilterRef.current = typeFilter;
```
WHAT: THREE refs instead of one. Debounce timer AND current query AND current typeFilter.
WHY: `queryRef` and `typeFilterRef` are needed to solve a stale closure problem in
`handlePageChange` and `handleTypeChange`.

Here is the problem without these refs:

```js
// BROKEN VERSION (without refs)
const handlePageChange = useCallback((newPage) => {
  setPage(newPage);
  doFetch(query, newPage, typeFilter); // STALE! query and typeFilter from when callback was created
  window.scrollTo({ top: 0, behavior: "smooth" });
}, [doFetch]); // only depends on doFetch, so never sees updated query/typeFilter
```

If the dependency array was `[doFetch, query, typeFilter]`, the callback would recreate
every time the user types (query changes on every keystroke). This would reset the debounce
timer and potentially cause other cascading re-renders.

The solution: store the latest values in refs. The callback reads from the ref (always current)
without needing them in the dependency array.

`queryRef.current = query` and `typeFilterRef.current = typeFilter` run on every render,
keeping the refs in sync. These assignments happen synchronously during render, before
any callbacks run — so when a callback reads `queryRef.current`, it always gets the
latest value from the most recent render.

```jsx
  const totalPages = Math.ceil(totalResults / RESULTS_PER_PAGE);
```
Same calculation as beginner. No difference.

```jsx
  const doFetch = useCallback(async (q, pageNum, type) => {
    if (!q.trim()) {
      setMovies([]); setTotalResults(0); setHasSearched(false);
      return;
    }
    setLoading(true); setError(""); setHasSearched(true);
    try {
      const typeParam = type ? `&type=${type}` : "";
      const res  = await fetch(
        `https://www.omdbapi.com/?s=${encodeURIComponent(q)}&page=${pageNum}&apikey=${OMDB_KEY}${typeParam}`
      );
      const data = await res.json();
      if (data.Response === "False") {
        setError(data.Error || "No results found.");
        setMovies([]); setTotalResults(0);
      } else {
        setMovies(data.Search);
        setTotalResults(parseInt(data.totalResults, 10));
        data.Search.forEach(m => fetchDetails(m.imdbID));
      }
    } catch {
      setError("Network error — please check your connection.");
    }
    setLoading(false);
  }, [OMDB_KEY, fetchDetails]);
```
WHAT: The core search function, memoised with useCallback.
WHY: Dependencies are `[OMDB_KEY, fetchDetails]`.
`OMDB_KEY` is stable (never changes at runtime).
`fetchDetails` is stable (memoised in AppContext with `[OMDB_KEY]`).
So `doFetch` is also stable — created once and never recreated.

This stability is important because `handleQueryChange` depends on `doFetch`.
If `doFetch` recreated on every render, `handleQueryChange` would also recreate,
and the debounce timer logic would misbehave (the handler reference changing mid-debounce).

The body is identical logic to the beginner version — just memoised.
Multiple `setState` calls on one line (`setLoading(true); setError(""); ...`) are fine —
React batches them into one render in React 18+.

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
WHAT: Memoised query change handler with debounce. Reads typeFilter via ref.
WHY: `[doFetch]` dependency — recreated only if doFetch changes (which is almost never).

`val` is used directly (not `queryRef.current`) inside the timeout because `val` is
the argument to this specific call — the character the user just typed. It is already
the correct current value; no ref needed for it.

`typeFilterRef.current` is used inside the timeout because the timeout fires 500ms later.
If the user had changed the type filter in that 500ms window, `typeFilter` from the
closure would be stale. The ref gives us the value at the moment the timeout fires
(not when it was set up).

```jsx
  const handleTypeChange = useCallback((type) => {
    setTypeFilter(type);
    setPage(1);
    doFetch(queryRef.current, 1, type);
  }, [doFetch]);
```
WHAT: Memoised type filter change handler. Reads query via ref.
WHY: `type` is the argument to this call — already correct.
`queryRef.current` — the user's current search query, read at the moment of execution.
If `query` state were read from the closure, the function created when `query = ""`
would always pass an empty search term, even if the user had typed "batman".

This is the core stale closure problem solved by the ref: the function was created
when query was "" (initial state), and without the ref it would always see "".

```jsx
  const handlePageChange = useCallback((newPage) => {
    setPage(newPage);
    doFetch(queryRef.current, newPage, typeFilterRef.current);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [doFetch]);
```
WHAT: Memoised page change handler. Reads both query and typeFilter via refs.
WHY: Both must be read from refs for the same reason — this callback was created once
and its closed-over `query` and `typeFilter` would both be the initial empty strings.

```jsx
  const clearSearch = useCallback(() => {
    setQuery(""); setMovies([]); setHasSearched(false); setError(""); setPage(1);
  }, []);
```
WHAT: Memoised clear function. Sets everything back to initial values.
WHY: Empty deps — the function does not read any state, only sets it. Perfectly stable.

The return statement is identical to the beginner version.

---

# 5. Header.jsx

Identical to the beginner version. No differences.
NavLink active states, badge counts, theme toggle button — all unchanged.

---

# 6. MovieCard.jsx

Identical to the beginner version. No differences.
Reads from detailsCache, stopPropagation on heart, staggered animation delay — all the same.

---

# 7. SkeletonGrid.jsx

Identical to the beginner version. No differences.

---

# 8. Pagination.jsx

Identical to the beginner version. No differences.

---

# 9. DiscoverPage.jsx

Mostly identical to beginner, with one difference in the trending fetch guard.

```jsx
  const alreadyFetched = useRef(false);

  useEffect(() => {
    if (alreadyFetched.current) return;
    alreadyFetched.current = true;
    loadTrending();
  }, []);
```
WHAT: Same Strict Mode guard as beginner version.
WHY: React 18 Strict Mode double-invocation. The ref prevents 16 API calls instead of 8.
This pattern is identical in both versions — it was already necessary from the start.

The `loadTrending` function uses the same `Promise.all` approach in both versions.
The JSX is identical.

---

# 10. MovieDetailPage.jsx

Identical to the beginner version in terms of logic and JSX.
The key functions `loadMovie`, `getRatingBars`, and `handleCopyLink` work exactly the same.
The TMDB data may arrive via `fetchTmdb` which uses Promise.all in the advanced version —
this is transparent to MovieDetailPage; it just awaits the result.

---

# 11. SavedPage.jsx

Identical to the beginner version. No differences.

---

# 12. HistoryPage.jsx

Identical to the beginner version. No differences.

---

# DEEP DIVE — WHY THESE ADVANCED PATTERNS MATTER

## 1. useCallback and reference stability

When a component re-renders, every function defined inside it is recreated:

```js
// This creates a NEW function object on every render
function MyComponent() {
  function handleClick() { ... } // new function every render
}
```

This matters because child components that receive functions as props will also
re-render (React sees a new prop value). In a small app this is fine — re-renders
are cheap. In this app, MovieCard receives functions from Context, and there may be
20+ MovieCards on screen. Unstable function references = 20 unnecessary re-renders
every time the parent renders.

`useCallback` memoises the function: React keeps the same function object between
renders as long as the dependencies haven't changed. Child components see the same
prop and skip re-rendering.

## 2. The ref-based cache read pattern

This is the most advanced pattern in the project. Here it is isolated:

```js
// The problem: useCallback with [] but needs to read current state
const cache = {}; // pretend this is state that updates

const getFromCache = useCallback((key) => {
  return cache[key]; // STALE — always reads the initial empty {}
}, []); // [] means never recreated — but then cache is forever empty inside

// The solution: sync a ref on every render
const cacheRef = useRef({});
cacheRef.current = cache; // runs every render, always current

const getFromCache = useCallback((key) => {
  return cacheRef.current[key]; // reads the ref — always current
}, []); // [] is now safe — doesn't need cache in deps
```

Why not just put `cache` in the dependency array?

```js
const getFromCache = useCallback((key) => {
  return cache[key];
}, [cache]); // recreates every time cache changes
```

In this app, `cache` updates every time a movie card loads its details. With 10 cards,
that is 10 updates, each creating a new `getFromCache`, each causing downstream callbacks
to update, each potentially causing re-renders. At some point this cascade triggers the
component to re-call `getFromCache` for all cards, which updates the cache again.
Infinite loop.

The ref breaks the cycle: the function is stable (created once), the ref provides
current data, no dependency loop exists.

## 3. Functional setState in async contexts

```js
// WRONG in concurrent async context
setState({ ...currentState, newKey: newValue }); 
// Each async call sees the same old currentState

// CORRECT
setState(prev => ({ ...prev, newKey: newValue }));
// Each async call gets the latest state via prev
```

This matters most in `fetchDetails` which is called for every card simultaneously.
Without functional setState, only the last card to resolve would end up in the cache.

## 4. Promise.all for parallel fetching

```js
// Sequential — total time = A + B (e.g. 400ms + 350ms = 750ms)
const videos  = await fetchVideos();
const credits = await fetchCredits();

// Parallel — total time = max(A, B) (e.g. max(400ms, 350ms) = 400ms)
const [videos, credits] = await Promise.all([fetchVideos(), fetchCredits()]);
```

For a detail page with both TMDB calls, this saves roughly 300-400ms of load time.
The user sees the cast and trailer appear noticeably faster.

## 5. Why the beginner version still works

The beginner version works correctly because it does not use useCallback.
Without useCallback, functions are recreated on every render with fresh closure values.
So `fetchDetails` in the beginner version always reads the current `detailsCache` because
it is recreated with the latest value every render.

The beginner version is NOT wrong. It is less optimised (more re-renders, function
objects recreated unnecessarily) but entirely correct. The advanced patterns become
necessary when:
- You start using useCallback (now you must manage stale closures)
- Performance visibly degrades from excessive re-renders
- You have many concurrent async operations writing to shared state

For a learning project or small app, the beginner approach is perfectly fine and easier
to understand. The advanced version demonstrates what production React applications
look like when performance and correctness are both required.

---

# SUMMARY — HOW THE ADVANCED VERSION CONNECTS

```
main.jsx
  └── AppProvider (AppContext.jsx)
        ├── Stable fetchDetails (useCallback + detailsRef)
        ├── Stable fetchTmdb (useCallback + tmdbRef + Promise.all)
        ├── Stable toggleFav (useCallback + functional setState + [])
        ├── Stable addToHistory (useCallback + functional setState + [])
        └── isFav (useCallback + [favorites])

App.jsx
  └── Routes
        ├── DiscoverPage
        │     ├── useSearch() → useCallback chain: doFetch → handleQueryChange/TypeChange/PageChange
        │     │                                    (stale query/typeFilter read via refs)
        │     └── loadTrending() → Promise.all(8 fetches)
        │
        ├── MovieDetailPage
        │     ├── loadMovie() → cache-first || fetchDetails (stable ref from AppContext)
        │     └── fetchTmdb() → Promise.all(videos + credits)
        │
        ├── SavedPage → reads favorites from AppContext
        └── HistoryPage → reads history from AppContext, groupByDate()

Performance characteristics:
  - fetchDetails: called ~10 times per search, all concurrent
    → Functional setState prevents race conditions
    → Stable reference prevents render cascade
  - fetchTmdb: called once per detail page visit
    → Promise.all saves ~400ms
    → Ref cache prevents refetch on back-navigation
  - All useCallback functions: stable references
    → Child components skip re-renders when parent re-renders
    → Debounce timer not disrupted by handler reference changes
```

The advanced version solves real bugs (infinite loops, race conditions, stale data)
that would surface in production. Every added complexity exists for a specific reason,
documented above. If you understand why each pattern was added, you understand
production-level React development.
