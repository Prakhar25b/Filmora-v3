import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";

export default function MovieCard({ movie, index = 0 }) {
  const { detailsCache, toggleFav, isFav } = useApp();
  const navigate = useNavigate();
  const details  = detailsCache[movie.imdbID];
  const fav      = isFav(movie.imdbID);
  const poster   = movie.Poster !== "N/A" ? movie.Poster : null;
  const rating   = details?.imdbRating && details.imdbRating !== "N/A" ? details.imdbRating : null;
  const genres   = details?.Genre && details.Genre !== "N/A"
    ? details.Genre.split(", ").slice(0, 2) : [];

  return (
    <div className="movie-card" style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}>
      <div className="card-poster" onClick={() => navigate(`/movie/${movie.imdbID}`)}>
        {poster
          ? <img src={poster} alt={movie.Title} loading="lazy" />
          : <div className="no-poster"><span>◈</span><p>No image</p></div>
        }
        <div className="card-overlay">
          <button className="details-btn">View details</button>
        </div>
        {rating && <div className="rating-badge">★ {rating}</div>}
      </div>

      <div className="card-info">
        <div className="card-title-row">
          <h3 className="card-title" title={movie.Title}>{movie.Title}</h3>
          <button
            className={`fav-btn ${fav ? "active" : ""}`}
            onClick={e => { e.stopPropagation(); toggleFav(movie); }}
            title={fav ? "Remove from saved" : "Save"}
          >
            {fav ? "♥" : "♡"}
          </button>
        </div>
        <p className="card-year">{movie.Year}</p>
        {genres.length > 0 && (
          <div className="card-genres">
            {genres.map(g => <span key={g} className="card-genre-tag">{g}</span>)}
          </div>
        )}
        {!details && (
          <div className="card-loading-row">
            <div className="inline-skeleton" /><div className="inline-skeleton short" />
          </div>
        )}
      </div>
    </div>
  );
}
