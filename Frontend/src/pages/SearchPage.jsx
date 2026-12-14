import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import MediaCard from '../components/MediaCard';
import Footer from '../components/Footer';
import { searchMulti } from '../utils/tmdb';

export default function SearchPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = searchParams.get('query') || '';

  const [movies, setMovies] = useState([]);
  const [tvShows, setTvShows] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!query) {
      navigate('/');
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setFilter('all');

    searchMulti(query, controller.signal)
      .then((data) => {
        const results = data.results || [];
        setMovies(results.filter((i) => i.media_type === 'movie' && i.poster_path).map((i) => ({ ...i, type: 'movie' })));
        setTvShows(results.filter((i) => i.media_type === 'tv' && i.poster_path).map((i) => ({ ...i, type: 'tv' })));
        setLoading(false);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setLoading(false);
      });

    return () => controller.abort();
  }, [query, navigate]);

  const visibleItems =
    filter === 'movie' ? movies : filter === 'tv' ? tvShows : [...movies, ...tvShows];

  return (
    <div className="cinema-shell">
      <Navbar />
      <main className="pd-page-wrap">
        <div className="pd-page-header">
          <h1 className="pd-page-title">
            Results for <span style={{ color: 'var(--accent-soft)' }}>"{query}"</span>
          </h1>
          <div className="pd-filter-pills">
            <button
              type="button"
              className={`pd-season-pill${filter === 'all' ? ' active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All ({movies.length + tvShows.length})
            </button>
            <button
              type="button"
              className={`pd-season-pill${filter === 'movie' ? ' active' : ''}`}
              onClick={() => setFilter('movie')}
            >
              Movies ({movies.length})
            </button>
            <button
              type="button"
              className={`pd-season-pill${filter === 'tv' ? ' active' : ''}`}
              onClick={() => setFilter('tv')}
            >
              Series ({tvShows.length})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="pd-grid">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="pd-card pd-skeleton" />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="pd-empty-state">
            <i className="fa-solid fa-film" />
            <h2>Nothing matched "{query}"</h2>
            <p>Try a different title or keyword.</p>
          </div>
        ) : (
          <div className="pd-grid">
            {visibleItems.map((item) => (
              <MediaCard key={`${item.type}-${item.id}`} item={item} />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
