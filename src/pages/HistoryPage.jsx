import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";

export default function HistoryPage() {
  const { history, clearHistory } = useApp();
  const navigate = useNavigate();

  const groupByDate = (items) => {
    const groups = {};
    items.forEach(item => {
      const d   = new Date(item.viewedAt);
      const now = new Date();
      let label;
      if (d.toDateString() === now.toDateString()) label = "Today";
      else {
        const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
        label = d.toDateString() === yesterday.toDateString()
          ? "Yesterday"
          : d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
      }
      if (!groups[label]) groups[label] = [];
      groups[label].push(item);
    });
    return groups;
  };

  const groups = groupByDate(history);

  return (
    <main className="main">
      <section className="search-hero minimal">
        <div>
          <p className="search-eyebrow">Your viewing activity</p>
          <h2 className="section-title" style={{marginTop:4}}>Watch history</h2>
        </div>
        {history.length > 0 && (
          <button className="clear-all-btn" onClick={clearHistory}>Clear history</button>
        )}
      </section>

      {history.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">◷</span>
          <p className="empty-title">No history yet</p>
          <p className="empty-sub">Movies you view will appear here automatically.</p>
        </div>
      ) : (
        Object.entries(groups).map(([label, items]) => (
          <div key={label} className="history-group">
            <p className="history-date-label">{label}</p>
            <div className="history-list">
              {items.map(movie => (
                <div key={movie.imdbID + movie.viewedAt} className="history-row"
                  onClick={() => navigate(`/movie/${movie.imdbID}`)}>
                  <div className="history-thumb">
                    {movie.Poster && movie.Poster !== "N/A"
                      ? <img src={movie.Poster} alt={movie.Title} />
                      : <span className="cast-placeholder">◈</span>
                    }
                  </div>
                  <div className="history-info">
                    <p className="history-title">{movie.Title}</p>
                    <p className="history-meta">{movie.Year} · {movie.Type}</p>
                  </div>
                  <p className="history-time">
                    {new Date(movie.viewedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </main>
  );
}
