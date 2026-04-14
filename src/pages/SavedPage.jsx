import { useApp } from "../context/AppContext";
import MovieCard from "../components/MovieCard";

export default function SavedPage() {
  const { favorites, toggleFav } = useApp();

  return (
    <main className="main">
      <section className="search-hero minimal">
        <div>
          <p className="search-eyebrow">Your saved films</p>
          <h2 className="section-title" style={{marginTop:4}}>
            {favorites.length} {favorites.length === 1 ? "film" : "films"} saved
          </h2>
        </div>
        {favorites.length > 0 && (
          <button className="clear-all-btn" onClick={() => favorites.forEach(m => toggleFav(m))}>
            Clear all
          </button>
        )}
      </section>

      {favorites.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">♡</span>
          <p className="empty-title">Nothing saved yet</p>
          <p className="empty-sub">Tap the heart on any film to save it here.</p>
        </div>
      ) : (
        <div className="movies-grid">
          {favorites.map((movie, i) => <MovieCard key={movie.imdbID} movie={movie} index={i} />)}
        </div>
      )}
    </main>
  );
}
