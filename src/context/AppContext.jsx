import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [favorites,     setFavorites]     = useState([]);
  const [history,       setHistory]       = useState([]);
  const [detailsCache,  setDetailsCache]  = useState({});
  const [tmdbCache,     setTmdbCache]     = useState({});
  const [theme,         setTheme]         = useState("dark");

  // Refs so async callbacks always read latest cache without stale closure
  const detailsRef = useRef({});
  const tmdbRef    = useRef({});
  detailsRef.current = detailsCache;
  tmdbRef.current    = tmdbCache;

  const OMDB_KEY = import.meta.env.VITE_OMDB_KEY || "a6d5380b";
  const TMDB_KEY = import.meta.env.VITE_TMDB_KEY || "";

  // ── Persist ──────────────────────────────────────────────────────────────
  useEffect(() => {
    try {
      setFavorites(JSON.parse(localStorage.getItem("fl_fav"))     || []);
      setHistory  (JSON.parse(localStorage.getItem("fl_history")) || []);
      const saved = localStorage.getItem("fl_theme");
      if (saved) setTheme(saved);
    } catch { /* ignore parse errors */ }
  }, []);

  useEffect(() => { localStorage.setItem("fl_fav",     JSON.stringify(favorites)); }, [favorites]);
  useEffect(() => { localStorage.setItem("fl_history", JSON.stringify(history));   }, [history]);
  useEffect(() => {
    localStorage.setItem("fl_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // ── OMDB fetch (cached via ref) ──────────────────────────────────────────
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

  // ── TMDB fetch (cached via ref) ──────────────────────────────────────────
  const fetchTmdb = useCallback(async (imdbID) => {
    if (!TMDB_KEY) return null;
    if (tmdbRef.current[imdbID]) return tmdbRef.current[imdbID];
    try {
      const findRes  = await fetch(
        `https://api.themoviedb.org/3/find/${imdbID}?api_key=${TMDB_KEY}&external_source=imdb_id`
      );
      const findData = await findRes.json();
      const item  = findData.movie_results?.[0] || findData.tv_results?.[0];
      if (!item) return null;

      const type   = findData.movie_results?.[0] ? "movie" : "tv";
      const tmdbId = item.id;

      const [vidRes, credRes] = await Promise.all([
        fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}/videos?api_key=${TMDB_KEY}`),
        fetch(`https://api.themoviedb.org/3/${type}/${tmdbId}/credits?api_key=${TMDB_KEY}`),
      ]);
      const [vidData, credData] = await Promise.all([vidRes.json(), credRes.json()]);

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

  // ── Favorites ────────────────────────────────────────────────────────────
  const toggleFav = useCallback((movie) => {
    setFavorites(prev => {
      const exists = prev.find(m => m.imdbID === movie.imdbID);
      return exists ? prev.filter(m => m.imdbID !== movie.imdbID) : [movie, ...prev];
    });
  }, []);

  const isFav = useCallback((imdbID) => favorites.some(m => m.imdbID === imdbID), [favorites]);

  // ── History ──────────────────────────────────────────────────────────────
  const addToHistory = useCallback((movie) => {
    setHistory(prev => {
      const filtered = prev.filter(m => m.imdbID !== movie.imdbID);
      return [{ ...movie, viewedAt: Date.now() }, ...filtered].slice(0, 30);
    });
  }, []);

  const clearHistory = useCallback(() => setHistory([]), []);

  // ── Theme ────────────────────────────────────────────────────────────────
  const toggleTheme = useCallback(() => setTheme(t => t === "dark" ? "light" : "dark"), []);

  return (
    <AppContext.Provider value={{
      favorites, toggleFav, isFav,
      history, addToHistory, clearHistory,
      detailsCache, fetchDetails,
      tmdbCache, fetchTmdb,
      theme, toggleTheme,
      OMDB_KEY, TMDB_KEY,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
