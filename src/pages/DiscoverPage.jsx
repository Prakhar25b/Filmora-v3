import { useEffect, useState, useRef } from "react";
import MovieCard    from "../components/MovieCard";
import SkeletonGrid from "../components/SkeletonGrid";
import Pagination   from "../components/Pagination";
import { useSearch } from "../hooks/useSearch";
import { useApp }    from "../context/AppContext";

const SORT_OPTIONS = [
  { value: "default",     label: "Relevance" },
  { value: "year_desc",   label: "Newest first" },
  { value: "year_asc",    label: "Oldest first" },
  { value: "rating_desc", label: "Highest rated" },
  { value: "title_asc",   label: "A → Z" },
];
const TYPE_OPTIONS = [
  { value: "",        label: "All types" },
  { value: "movie",   label: "Movies" },
  { value: "series",  label: "TV Series" },
  { value: "episode", label: "Episodes" },
];

const TRENDING_IDS = [
  "tt9362722","tt1630029","tt15239678","tt6791350",
  "tt1877830","tt21807222","tt0848228","tt4154796",
];

export default function DiscoverPage() {
  const { detailsCache, fetchDetails, OMDB_KEY } = useApp();
  const {
    query, handleQueryChange, clearSearch,
    movies, loading, error, hasSearched,
    page, totalPages, totalResults, handlePageChange,
    sortBy, setSortBy, typeFilter, handleTypeChange,
  } = useSearch();

  const [trending,        setTrending]        = useState([]);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    (async () => {
      setTrendingLoading(true);
      const results = await Promise.all(
        TRENDING_IDS.map(id =>
          fetch(`https://www.omdbapi.com/?i=${id}&apikey=${OMDB_KEY}`)
            .then(r => r.json())
            .catch(() => null)
        )
      );
      const valid = results.filter(r => r && r.Response === "True");
      setTrending(valid);
      valid.forEach(m => fetchDetails(m.imdbID));
      setTrendingLoading(false);
    })();
  }, [OMDB_KEY, fetchDetails]);

  const getSorted = (list) => {
    const withD = list.map(m => ({ ...m, _d: detailsCache[m.imdbID] }));
    switch (sortBy) {
      case "year_desc":   return [...withD].sort((a,b) => parseInt(b.Year)-parseInt(a.Year));
      case "year_asc":    return [...withD].sort((a,b) => parseInt(a.Year)-parseInt(b.Year));
      case "rating_desc": return [...withD].sort((a,b) =>
        (parseFloat(b._d?.imdbRating)||0) - (parseFloat(a._d?.imdbRating)||0));
      case "title_asc":   return [...withD].sort((a,b) => a.Title.localeCompare(b.Title));
      default:            return withD;
    }
  };

  const displayMovies = getSorted(movies);

  return (
    <main className="main">
      <section className="search-hero">
        <p className="search-eyebrow">Search the universe of cinema</p>
        <div className="search-bar">
          <span className="search-icon">⌕</span>
          <input
            type="text"
            value={query}
            placeholder="Title, director, keyword…"
            onChange={e => handleQueryChange(e.target.value)}
            className="search-input"
            autoFocus
          />
          {query && <button className="clear-btn" onClick={clearSearch}>✕</button>}
        </div>
        <div className="controls-row">
          <div className="type-pills">
            {TYPE_OPTIONS.map(opt => (
              <button key={opt.value}
                className={`type-pill ${typeFilter === opt.value ? "active" : ""}`}
                onClick={() => handleTypeChange(opt.value)}>
                {opt.label}
              </button>
            ))}
          </div>
          <div className="sort-wrap">
            <label className="sort-label">Sort</label>
            <select className="sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
              {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>
      </section>

      {!loading && hasSearched && !error && totalResults > 0 && (
        <div className="results-meta">
          <span>{totalResults.toLocaleString()} results for <em>"{query}"</em></span>
          <span>Page {page} of {totalPages}</span>
        </div>
      )}

      {error && (
        <div className="empty-state">
          <span className="empty-icon">⊘</span>
          <p className="empty-title">{error}</p>
          <p className="empty-sub">Try a different title or check your spelling.</p>
        </div>
      )}

      {loading && <SkeletonGrid count={8} />}

      {!loading && displayMovies.length > 0 && (
        <>
          <div className="movies-grid">
            {displayMovies.map((movie, i) => (
              <MovieCard key={movie.imdbID} movie={movie} index={i} />
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={handlePageChange} />
        </>
      )}

      {!hasSearched && !loading && (
        <>
          <div className="section-header">
            <h2 className="section-title">Trending now</h2>
            <span className="section-sub">Handpicked classics &amp; hits</span>
          </div>
          {trendingLoading
            ? <SkeletonGrid count={8} />
            : (
              <div className="movies-grid">
                {trending.map((movie, i) => (
                  <MovieCard key={movie.imdbID} movie={movie} index={i} />
                ))}
              </div>
            )
          }
        </>
      )}
    </main>
  );
}
