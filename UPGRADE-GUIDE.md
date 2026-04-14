# 🎬 Filmora v3 — Beginner's Upgrade Guide (v2 → v3)

> **What is this file?**
> This README explains everything that changed between **Filmora v2** (the beginner-friendly version) and **Filmora v3** (this upgraded version). It is written for beginners — every concept is explained from scratch with analogies and code examples.

---

## 🧠 The Big Picture First

Before diving in, it's important to understand the philosophy of this upgrade.

**v2 focused on features.** It introduced React Router, Context, custom hooks, a detail page, history, trending, and dark mode. The code was written to be as readable as possible — lots of comments, descriptive variable names, and blank lines for breathing room.

**v3 focuses on correctness and performance.** The features are identical. What changed is *how* the code works internally. Three specific problems were fixed:

1. **Stale closures** — async functions reading old data
2. **Unnecessary re-renders** — context causing components to re-render more than needed
3. **Sequential API calls** — waiting for one request to finish before starting another

Each of these is a real-world performance and correctness issue that you will encounter in professional React development. This guide explains all three from scratch.

---

## 🔧 What Files Changed

| File | What was upgraded |
|---|---|
| `context/AppContext.jsx` | `useCallback` on all functions, `useRef` for cache, `try/catch` on localStorage, `createContext(null)` |
| `hooks/useSearch.js` | `useCallback` on all handlers, `useRef` for stale-closure-safe query/typeFilter reads |
| `src/pages/MovieDetailPage.jsx` | Inline IIFE instead of separate `loadMovie` function, `fav` moved to top level |
| `src/pages/DiscoverPage.jsx` | Inline IIFE instead of separate `loadTrending` function, proper `useEffect` dependencies |
| `src/components/MovieCard.jsx` | Default prop value added for `index`, minor code cleanup |
| All files | Code compacted, comments trimmed, blank lines removed |

---

## 🐛 Upgrade 1: Fixing Stale Closures with `useRef`

### What is a stale closure? (Beginner explanation)

In JavaScript, when you create a function, it "captures" the variables around it at the time it was created. This is called a **closure**.

In React, when you write an async function inside a component or hook, it captures the current value of state variables. But here's the problem: by the time the async function finishes (after an API call), the state might have changed — but the function is still reading the old captured value. This is called a **stale closure**.

**Simple analogy:** Imagine you write a reminder note that says "text me back at [your current phone number]" and give it to someone. Three months later they find the note and text your old number. You've changed numbers since then — the note is "stale". That's exactly what a stale closure is.

### How this bug appeared in v2

In `AppContext.jsx`, `fetchDetails` was written like this in v2:
```js
// v2 — stale closure bug
async function fetchDetails(imdbID) {
  if (detailsCache[imdbID]) return detailsCache[imdbID]; // ← reads stale snapshot!
  ...
}
```

The problem: `detailsCache` inside this function is captured when the function is first created. If 5 movie fetches fire simultaneously, the function might check an old `detailsCache` that doesn't yet include the first fetch — and fire the same request twice (or more).

### The v3 fix — mirror state into a ref

```js
// v3 fix
const detailsRef = useRef({});       // create a ref
detailsRef.current = detailsCache;   // keep it in sync on every render

const fetchDetails = useCallback(async (imdbID) => {
  if (detailsRef.current[imdbID]) return detailsRef.current[imdbID]; // ← always current!
  ...
}, [OMDB_KEY]);
```

**Why does this work?**
A `useRef` object is a container whose `.current` property you can mutate freely — and reading it always gives you the latest value, even inside an async callback. By writing `detailsRef.current = detailsCache` at the top of the component body (outside of any `useEffect`), it updates synchronously on every render, so `detailsRef.current` always reflects the current cache.

This same pattern is applied to `tmdbCache` with `tmdbRef` in the Context, and to `query` and `typeFilter` with `queryRef` and `typeFilterRef` in `useSearch.js`.

### The `useSearch.js` stale closure fix

In v2, `handleTypeChange` and `handlePageChange` read directly from state:
```js
// v2 — stale closure in event handlers
function handleTypeChange(type) {
  setTypeFilter(type);
  searchMovies(query, 1, type); // ← "query" is the captured value, might be stale
}

function handlePageChange(newPage) {
  setPage(newPage);
  searchMovies(query, newPage, typeFilter); // ← both "query" and "typeFilter" might be stale
}
```

In v3, refs track the latest values:
```js
// v3 fix
const queryRef      = useRef("");
const typeFilterRef = useRef("");
queryRef.current      = query;       // synced every render
typeFilterRef.current = typeFilter;  // synced every render

const handleTypeChange = useCallback((type) => {
  setTypeFilter(type);
  doFetch(queryRef.current, 1, type); // ← always the latest query
}, [doFetch]);

const handlePageChange = useCallback((newPage) => {
  setPage(newPage);
  doFetch(queryRef.current, newPage, typeFilterRef.current); // ← always latest values
}, [doFetch]);
```

---

## ⚡ Upgrade 2: `useCallback` — Stopping Unnecessary Re-renders

### What is `useCallback`? (Beginner explanation)

In React, whenever a component re-renders, every `function` declared inside it is recreated — it gets a brand new reference in memory. This matters because React's comparison for "did this prop change?" is based on reference equality.

So if a parent component passes a function as a prop to a child, and the parent re-renders (even for an unrelated reason), the child sees a "new" function reference and re-renders too — even if the function does exactly the same thing.

`useCallback` tells React: "give me the same function reference unless one of my dependencies changes."

**Simple analogy:** Imagine every time you hand someone a piece of paper, you re-print the paper even if the text hasn't changed. React does this with functions by default. `useCallback` is like saying "just hand them the same paper — it hasn't changed."

### How v2 created this problem

In v2's `AppContext.jsx`, every function was a plain `function` declaration:
```js
// v2 — new function reference every render
function toggleFav(movie) { ... }
function isFav(imdbID) { ... }
function addToHistory(movie) { ... }
function clearHistory() { ... }
function toggleTheme() { ... }
```

Every time any state in the Context changes (e.g. you add a movie to favourites), the entire Context re-renders, creating new references for all these functions. Every component that reads from Context receives "new" functions and re-renders — even if those components don't use favourites at all.

### The v3 fix

```js
// v3 — stable function references with useCallback
const toggleFav = useCallback((movie) => {
  setFavorites(prev => {
    const exists = prev.find(m => m.imdbID === movie.imdbID);
    return exists ? prev.filter(m => m.imdbID !== movie.imdbID) : [movie, ...prev];
  });
}, []); // empty array = this function never changes

const isFav = useCallback(
  (imdbID) => favorites.some(m => m.imdbID === imdbID),
  [favorites] // only recreated when favorites changes
);

const clearHistory  = useCallback(() => setHistory([]), []);
const toggleTheme   = useCallback(() => setTheme(t => t === "dark" ? "light" : "dark"), []);
```

Notice also that `toggleFav` in v3 uses the **functional update form** of `setFavorites`:
```js
// v2 — reads favorites from closure (potential stale value)
setFavorites(favorites.filter(...));

// v3 — reads latest value via updater function (always correct)
setFavorites(prev => prev.filter(...));
```

The `prev =>` form tells React "give me the latest state right now" — avoiding another class of stale closure bugs.

### Same upgrade applied in `useSearch.js`

All five handler functions in `useSearch` are now `useCallback`:
```js
const doFetch          = useCallback(async (q, pageNum, type) => { ... }, [OMDB_KEY, fetchDetails]);
const handleQueryChange = useCallback((val) => { ... }, [doFetch]);
const handleTypeChange  = useCallback((type) => { ... }, [doFetch]);
const handlePageChange  = useCallback((newPage) => { ... }, [doFetch]);
const clearSearch       = useCallback(() => { ... }, []);
```

---

## 🚀 Upgrade 3: Parallel TMDB Fetches with `Promise.all`

### What changed

In v2, fetching TMDB data (trailers + cast) for a movie detail page made two requests **one after another**:
```js
// v2 — sequential: wait for videos, THEN fetch credits
const videosResponse  = await fetch(`.../videos`);
const videosData      = await videosResponse.json();

const creditsResponse = await fetch(`.../credits`);
const creditsData     = await creditsResponse.json();
```

In v3, both requests are sent **at the same time**:
```js
// v3 — parallel: both requests fire simultaneously
const [vidRes, credRes] = await Promise.all([
  fetch(`.../videos`),
  fetch(`.../credits`),
]);
const [vidData, credData] = await Promise.all([vidRes.json(), credRes.json()]);
```

### Why this matters

If each TMDB request takes 300ms, the v2 approach takes **600ms total** (300 + 300). The v3 approach takes **~300ms total** — both responses arrive together.

### What is `Promise.all`?

`Promise.all` takes an array of promises and returns a single promise that resolves when ALL of them have completed. It fires all of them at the same time rather than waiting for each one to finish before starting the next.

**Analogy:** Imagine you're in a restaurant and need to order both a drink and a starter. In v2, you wait for the waiter to bring your drink before you order the starter. In v3, you order both at the same time.

---

## 🛡️ Upgrade 4: `try/catch` on localStorage Parsing

### What changed

In v2, loading saved data from `localStorage` was written as:
```js
// v2 — unguarded, crashes if localStorage is corrupted
const savedFavs = localStorage.getItem("cm_fav");
if (savedFavs) setFavorites(JSON.parse(savedFavs));
```

In v3, it's wrapped in `try/catch`:
```js
// v3 — safe, ignores corrupted data
try {
  setFavorites(JSON.parse(localStorage.getItem("cm_fav"))     || []);
  setHistory  (JSON.parse(localStorage.getItem("cm_history")) || []);
  const saved = localStorage.getItem("cm_theme");
  if (saved) setTheme(saved);
} catch { /* ignore parse errors */ }
```

### Why this matters

`JSON.parse` throws an error if the string it receives is not valid JSON. `localStorage` can become corrupted for several reasons:
- A browser extension modifying your storage
- A previous version of the app saving data in a different format
- Partial writes interrupted by a browser crash

Without `try/catch`, any corruption causes the entire app to crash on startup with a `SyntaxError`. With `try/catch`, the app silently resets to empty defaults — the user might lose their saved data but the app doesn't break.

---

## 🔎 Upgrade 5: `createContext(null)` Instead of `createContext()`

### What changed

```js
// v2
const AppContext = createContext();

// v3
const AppContext = createContext(null);
```

### Why this matters

When you call `createContext()` with no argument, the default context value is `undefined`. If a component accidentally uses `useApp()` outside of the `AppProvider` wrapper (which should never happen, but bugs occur), it will receive `undefined` and silently fail in hard-to-debug ways.

By passing `null`, the default is explicit. A component using `useApp()` outside a provider will get `null`, and when it tries to destructure properties from `null` (e.g. `const { favorites } = useApp()`), it will throw a clear, visible error immediately — much easier to diagnose.

---

## 🧹 Upgrade 6: Inline IIFE Pattern in `useEffect`

### What changed

In v2, `useEffect` called a separately defined async function:
```js
// v2 — separate async function
useEffect(() => {
  loadMovie();
}, [imdbID]);

async function loadMovie() {
  setLoading(true);
  const detail = await fetchDetails(imdbID);
  ...
}
```

In v3, the async logic runs as an **IIFE** (Immediately Invoked Function Expression) directly inside the effect:
```js
// v3 — IIFE inside useEffect
useEffect(() => {
  window.scrollTo({ top: 0 });
  (async () => {
    setLoading(true);
    const detail = detailsCache[imdbID] || await fetchDetails(imdbID);
    ...
  })();
}, [imdbID]);
```

### Why the IIFE pattern?

`useEffect` itself cannot be `async` (React doesn't support it). The v2 solution — defining a named function and calling it — works, but creates a detached function that lives outside the effect's scope, making it harder to see which variables it closes over.

The IIFE keeps everything in one place: the effect and its logic are colocated. The `(async () => { ... })()` syntax is just a function that's defined and immediately called.

---

## 🎯 Summary: What v3 Teaches You

If you're learning React, here are the advanced concepts this version demonstrates:

| Concept | Where to find it | What it does |
|---|---|---|
| `useCallback` | `AppContext.jsx`, `useSearch.js` | Stabilise function references to prevent unnecessary re-renders |
| `useRef` for latest-value reads | `AppContext.jsx`, `useSearch.js` | Read the current state value inside async callbacks without stale closures |
| Functional state updates (`prev =>`) | `AppContext.jsx` — `toggleFav`, `addToHistory` | Always read the latest state value when updating based on previous state |
| `Promise.all` for parallel requests | `AppContext.jsx` — `fetchTmdb` | Fire multiple API calls simultaneously instead of sequentially |
| `try/catch` on `JSON.parse` | `AppContext.jsx` — localStorage load | Gracefully handle corrupted storage without crashing the app |
| `createContext(null)` | `AppContext.jsx` | Explicit default for safer debugging |
| IIFE in `useEffect` | `MovieDetailPage.jsx`, `DiscoverPage.jsx` | Run async logic directly inside an effect without a separate function |

---

## 🆚 Side-by-Side: v2 vs v3 — The Most Important Change

Here is the most important single difference — the stale closure fix in `fetchDetails`:

**v2:**
```js
// Reads detailsCache from the closure — may be stale
async function fetchDetails(imdbID) {
  if (detailsCache[imdbID]) return detailsCache[imdbID];
  ...
}
```

**v3:**
```js
// Mirrors detailsCache into a ref
const detailsRef = useRef({});
detailsRef.current = detailsCache; // synced every render

// Always reads from the ref — always current
const fetchDetails = useCallback(async (imdbID) => {
  if (detailsRef.current[imdbID]) return detailsRef.current[imdbID];
  ...
}, [OMDB_KEY]);
```

In v2, if 10 movie cards all call `fetchDetails` on first load, some of them might not find their cached result (because the cache hasn't updated yet in their captured closure) and fire duplicate API requests. In v3, every call reads the truly current cache via the ref, so duplicates are correctly avoided.

---

## 🛠️ How to Run v3

```bash
# 1. Install dependencies
npm install

# 2. Set up API keys
cp .env.example .env
# Fill in VITE_OMDB_KEY and optionally VITE_TMDB_KEY

# 3. Start the dev server
npm run dev
# Open http://localhost:5173
```

---

*Filmora v3 — same features as v2, production-grade internals. Built with React 19, Vite, React Router DOM v6, OMDB API, and TMDB API.*
