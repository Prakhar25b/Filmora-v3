import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useApp } from "../context/AppContext";

export default function MovieDetailPage() {
  const { imdbID }  = useParams();
  const navigate    = useNavigate();
  const { fetchDetails, fetchTmdb, detailsCache, tmdbCache, toggleFav, isFav, addToHistory } = useApp();

  const [loading,  setLoading]  = useState(true);
  const [movie,    setMovie]    = useState(null);
  const [tmdb,     setTmdb]     = useState(null);
  const [copied,   setCopied]   = useState(false);
  const [showTrailer, setShowTrailer] = useState(false);

  const fav = movie ? isFav(movie.imdbID) : false;

  useEffect(() => {
    window.scrollTo({ top: 0 });
    (async () => {
      setLoading(true);
      const detail = detailsCache[imdbID] || await fetchDetails(imdbID);
      if (detail) {
        setMovie(detail);
        addToHistory(detail);
        const tmdbData = await fetchTmdb(imdbID);
        setTmdb(tmdbData);
      }
      setLoading(false);
    })();
  }, [imdbID]);

  const handleCopy = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Ratings bar data from OMDB Ratings array
  const getRatingBars = () => {
    if (!movie?.Ratings) return [];
    return movie.Ratings.map(r => {
      let pct = 0;
      if (r.Value.includes("/10")) pct = (parseFloat(r.Value) / 10) * 100;
      else if (r.Value.includes("/100")) pct = parseFloat(r.Value);
      else if (r.Value.includes("%")) pct = parseFloat(r.Value);
      const label = r.Source === "Internet Movie Database" ? "IMDb"
                  : r.Source === "Rotten Tomatoes"         ? "Rotten Tomatoes"
                  : "Metacritic";
      return { label, value: r.Value, pct: Math.round(pct) };
    });
  };

  if (loading) return (
    <main className="main detail-loading">
      <div className="detail-skeleton">
        <div className="skeleton-backdrop" />
        <div className="skeleton-detail-body">
          <div className="skeleton-line wide" style={{height:28,marginBottom:12}} />
          <div className="skeleton-line med"  style={{height:16,marginBottom:8}} />
          <div className="skeleton-line short" />
        </div>
      </div>
    </main>
  );

  if (!movie) return (
    <main className="main">
      <div className="empty-state">
        <span className="empty-icon">⊘</span>
        <p className="empty-title">Movie not found</p>
        <button className="page-btn" onClick={() => navigate(-1)}>← Go back</button>
      </div>
    </main>
  );

  const ratings = getRatingBars();
  const poster  = movie.Poster !== "N/A" ? movie.Poster : null;
  const backdrop = tmdb?.backdrop;

  return (
    <main className="main detail-main">
      {/* Backdrop */}
      {backdrop && (
        <div className="detail-backdrop" style={{ backgroundImage: `url(${backdrop})` }}>
          <div className="detail-backdrop-fade" />
        </div>
      )}

      {/* Back */}
      <button className="back-btn" onClick={() => navigate(-1)}>← Back</button>

      <div className="detail-layout">
        {/* Poster */}
        <div className="detail-poster-col">
          {poster
            ? <img src={poster} alt={movie.Title} className="detail-poster-img" />
            : <div className="detail-no-poster"><span>◈</span></div>
          }
        </div>

        {/* Info */}
        <div className="detail-info-col">
          <p className="modal-eyebrow">{movie.Year} · {movie.Type} {movie.Country && movie.Country !== "N/A" ? `· ${movie.Country}` : ""}</p>
          <h1 className="detail-title">{movie.Title}</h1>

          {/* Meta chips */}
          <div className="modal-meta">
            {movie.imdbRating && movie.imdbRating !== "N/A" && <span className="meta-chip rating">★ {movie.imdbRating}</span>}
            {movie.Runtime     && movie.Runtime     !== "N/A" && <span className="meta-chip">{movie.Runtime}</span>}
            {movie.Rated       && movie.Rated       !== "N/A" && <span className="meta-chip">{movie.Rated}</span>}
            {movie.imdbVotes   && movie.imdbVotes   !== "N/A" && <span className="meta-chip">{parseInt(movie.imdbVotes.replace(/,/g,"")).toLocaleString()} votes</span>}
          </div>

          {/* Genres */}
          {movie.Genre && movie.Genre !== "N/A" && (
            <div className="modal-genres">
              {movie.Genre.split(", ").map(g => <span key={g} className="genre-tag">{g}</span>)}
            </div>
          )}

          {/* Plot */}
          {movie.Plot && movie.Plot !== "N/A" && <p className="modal-plot">{movie.Plot}</p>}

          {/* Ratings bars */}
          {ratings.length > 0 && (
            <div className="ratings-section">
              {ratings.map(r => (
                <div key={r.label} className="rating-bar-row">
                  <span className="rating-bar-label">{r.label}</span>
                  <div className="rating-bar-track">
                    <div className="rating-bar-fill" style={{ width: `${r.pct}%` }} />
                  </div>
                  <span className="rating-bar-value">{r.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Credits */}
          <div className="modal-credits">
            {movie.Director && movie.Director !== "N/A" && <p><span className="credit-label">Director</span>{movie.Director}</p>}
            {movie.Writer   && movie.Writer   !== "N/A" && <p><span className="credit-label">Writer</span>{movie.Writer}</p>}
            {movie.Actors   && movie.Actors   !== "N/A" && <p><span className="credit-label">Cast</span>{movie.Actors}</p>}
            {movie.Awards   && movie.Awards   !== "N/A" && <p><span className="credit-label">Awards</span>{movie.Awards}</p>}
            {movie.Language && movie.Language !== "N/A" && <p><span className="credit-label">Language</span>{movie.Language}</p>}
          </div>

          {/* Actions */}
          <div className="modal-actions">
            {tmdb?.trailerKey ? (
              <button className="trailer-link" onClick={() => setShowTrailer(true)}>▶ Watch trailer</button>
            ) : (
              <a className="trailer-link"
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(movie.Title + " " + movie.Year + " trailer")}`}
                target="_blank" rel="noopener noreferrer">
                ▶ Watch trailer
              </a>
            )}
            <a className="imdb-link" href={`https://www.imdb.com/title/${movie.imdbID}`} target="_blank" rel="noopener noreferrer">
              IMDb →
            </a>
            <button className={`share-btn ${copied ? "copied" : ""}`} onClick={handleCopy}>
              {copied ? "✓ Copied!" : "⎘ Share"}
            </button>
            <button className={`fav-btn-lg ${fav ? "active" : ""}`} onClick={() => toggleFav(movie)}>
              {fav ? "♥ Saved" : "♡ Save"}
            </button>
          </div>
        </div>
      </div>

      {/* TMDB Cast row */}
      {tmdb?.cast?.length > 0 && (
        <section className="cast-section">
          <h2 className="section-title" style={{marginBottom:"16px"}}>Cast</h2>
          <div className="cast-row">
            {tmdb.cast.map(person => (
              <Link key={person.name} to={`/?actor=${encodeURIComponent(person.name)}`} className="cast-card">
                <div className="cast-photo">
                  {person.photo
                    ? <img src={person.photo} alt={person.name} loading="lazy" />
                    : <span className="cast-placeholder">◈</span>
                  }
                </div>
                <p className="cast-name">{person.name}</p>
                <p className="cast-char">{person.character}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Trailer modal */}
      {showTrailer && tmdb?.trailerKey && (
        <div className="trailer-overlay" onClick={() => setShowTrailer(false)}>
          <div className="trailer-modal" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowTrailer(false)}>✕</button>
            <iframe
              width="100%" height="100%"
              src={`https://www.youtube.com/embed/${tmdb.trailerKey}?autoplay=1`}
              title="Trailer"
              frameBorder="0"
              allow="autoplay; encrypted-media"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </main>
  );
}
