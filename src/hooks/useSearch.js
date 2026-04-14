import { useState, useRef, useCallback } from "react";
import { useApp } from "../context/AppContext";

const RESULTS_PER_PAGE = 10;

export function useSearch() {
  const { OMDB_KEY, fetchDetails } = useApp();

  const [query,        setQuery]        = useState("");
  const [movies,       setMovies]       = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState("");
  const [hasSearched,  setHasSearched]  = useState(false);
  const [page,         setPage]         = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [sortBy,       setSortBy]       = useState("default");
  const [typeFilter,   setTypeFilter]   = useState("");

  const debounceRef   = useRef(null);
  // Refs to avoid stale closures in callbacks
  const queryRef      = useRef("");
  const typeFilterRef = useRef("");
  queryRef.current      = query;
  typeFilterRef.current = typeFilter;

  const totalPages = Math.ceil(totalResults / RESULTS_PER_PAGE);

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

  const handleQueryChange = useCallback((val) => {
    setQuery(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(1);
      doFetch(val, 1, typeFilterRef.current);
    }, 500);
  }, [doFetch]);

  const handleTypeChange = useCallback((type) => {
    setTypeFilter(type);
    setPage(1);
    doFetch(queryRef.current, 1, type);
  }, [doFetch]);

  const handlePageChange = useCallback((newPage) => {
    setPage(newPage);
    doFetch(queryRef.current, newPage, typeFilterRef.current);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [doFetch]);

  const clearSearch = useCallback(() => {
    setQuery(""); setMovies([]); setHasSearched(false); setError(""); setPage(1);
  }, []);

  return {
    query, handleQueryChange, clearSearch,
    movies, loading, error, hasSearched,
    page, totalPages, totalResults, handlePageChange,
    sortBy, setSortBy,
    typeFilter, handleTypeChange,
  };
}
