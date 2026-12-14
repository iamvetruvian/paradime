import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Carousel from '../components/Carousel';
import Footer from '../components/Footer';
import useAuth from '../hooks/useAuth';
import {
  getTrending,
  getTopMovies,
  getTopTv,
  getClassics,
  getMediaDetails,
  getEpisodeDetails,
  imgBackdrop,
  imgPoster,
  imgStill,
} from '../utils/tmdb';

export default function HomePage() {
  const navigate = useNavigate();
  const user = useAuth();

  const [heroItems, setHeroItems] = useState([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroBg, setHeroBg] = useState('');
  const [heroPaused, setHeroPaused] = useState(false);
  const [plattersLoading, setPlattersLoading] = useState(true);
  const [platters, setPlatters] = useState({ topMovies: [], topTv: [], trending: [], classics: [] });
  const [continueWatching, setContinueWatching] = useState([]);
  const intervalRef = useRef(null);
  const touchStartRef = useRef(null);

  useEffect(() => {
    getTrending()
      .then((data) => {
        const items = (data.results || []).filter((i) => i.backdrop_path).slice(0, 5);
        setHeroItems(items);
        if (items[0]?.backdrop_path) {
          const low = imgBackdrop(items[0].backdrop_path, 'w300');
          const high = imgBackdrop(items[0].backdrop_path, 'w1280');
          setHeroBg(low);
          const img = new Image();
          img.src = high;
          img.onload = () => setHeroBg(high);
        }
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    Promise.all([getTopMovies(), getTopTv(), getTrending(), getClassics()])
      .then(([tm, tt, tr, cl]) => {
        setPlatters({
          topMovies: tm.results?.map((i) => ({ ...i, type: 'movie' })) || [],
          topTv: tt.results?.map((i) => ({ ...i, type: 'tv' })) || [],
          trending: tr.results?.map((i) => ({ ...i, type: i.media_type || 'movie' })) || [],
          classics: cl.results?.map((i) => ({ ...i, type: 'movie' })) || [],
        });
        setPlattersLoading(false);
      })
      .catch(() => setPlattersLoading(false));
  }, []);

  // Parallelized Continue Watching using cached TMDB requests
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetch('/api/history')
      .then((r) => r.json())
      .then(async (history) => {
        if (!history?.length) return;
        const uncompleted = history
          .filter((i) => i.currentTime != null && i.duration != null && i.currentTime < i.duration)
          .slice(0, 10);
        if (!uncompleted.length) return;

        const resolved = await Promise.all(
          uncompleted.map(async (item) => {
            try {
              if (item.mediaType === 'tv') {
                const [ep, show] = await Promise.all([
                  getEpisodeDetails(item.tmdbId, item.season, item.episode),
                  getMediaDetails('tv', item.tmdbId),
                ]);
                const imgUrl = ep?.still_path
                  ? imgStill(ep.still_path)
                  : show?.backdrop_path
                    ? imgBackdrop(show.backdrop_path, 'w780')
                    : imgPoster(show?.poster_path, 'w342');
                return {
                  id: item.tmdbId,
                  type: 'tv',
                  imgUrl,
                  overlayTitle: `${show?.name || 'Series'}: S${item.season} · E${item.episode}`,
                  playUrl: `/play?type=tv&id=${item.tmdbId}&s=${item.season}&e=${item.episode}`,
                  progress: Math.min((item.currentTime / item.duration) * 100, 100),
                };
              }
              const movie = await getMediaDetails('movie', item.tmdbId);
              const imgUrl = movie?.backdrop_path
                ? imgBackdrop(movie.backdrop_path, 'w780')
                : imgPoster(movie?.poster_path, 'w342');
              return {
                id: item.tmdbId,
                type: 'movie',
                imgUrl,
                overlayTitle: movie?.title || 'Movie',
                playUrl: `/play?type=movie&id=${item.tmdbId}`,
                progress: Math.min((item.currentTime / item.duration) * 100, 100),
              };
            } catch {
              return null;
            }
          }),
        );

        if (active) setContinueWatching(resolved.filter(Boolean));
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!heroItems.length || heroPaused) return;
    intervalRef.current = setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroItems.length);
    }, 5500);
    return () => clearInterval(intervalRef.current);
  }, [heroItems, heroPaused]);

  useEffect(() => {
    if (!heroItems.length) return;
    const item = heroItems[heroIndex];
    if (item?.backdrop_path) {
      const high = imgBackdrop(item.backdrop_path, 'w1280');
      const img = new Image();
      img.src = high;
      img.onload = () => setHeroBg(high);
    }
    const nextItem = heroItems[(heroIndex + 1) % heroItems.length];
    if (nextItem?.backdrop_path) {
      const pre = new Image();
      pre.src = imgBackdrop(nextItem.backdrop_path, 'w1280');
    }
  }, [heroIndex, heroItems]);

  const currentHero = heroItems[heroIndex];
  const mediaType = currentHero?.media_type || (currentHero?.title ? 'movie' : 'tv');
  const heroYear = (currentHero?.release_date || currentHero?.first_air_date || '').slice(0, 4);

  const handleHeroTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    setHeroPaused(true);
  };

  const handleHeroTouchEnd = (e) => {
    setHeroPaused(false);
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !heroItems.length || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      setHeroIndex((i) => (dx < 0 ? (i + 1) % heroItems.length : (i - 1 + heroItems.length) % heroItems.length));
    }
  };

  return (
    <div className="cinema-shell">
      <Navbar />

      <section
        className="pd-hero"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onTouchStart={handleHeroTouchStart}
        onTouchEnd={handleHeroTouchEnd}
      >
        <div className="pd-hero-media">
          {heroBg && (
            <img
              key={heroBg}
              className="pd-hero-img active"
              src={heroBg}
              alt={currentHero ? currentHero.title || currentHero.name : ''}
              fetchPriority="high"
            />
          )}
        </div>
        <div className="pd-hero-vignette" />

        <div className="pd-hero-content">
          {currentHero ? (
            <div className="pd-hero-inner" key={currentHero.id}>
              <div className="pd-hero-badges">
                <span className="pd-badge pd-badge-accent">
                  <i className="fa-solid fa-fire" /> Trending #{heroIndex + 1}
                </span>
                <span className="pd-badge">{mediaType === 'tv' ? 'Series' : 'Movie'}</span>
                {heroYear && <span className="pd-badge">{heroYear}</span>}
                {currentHero.vote_average > 0 && (
                  <span className="pd-badge pd-badge-rating">
                    <i className="fa-solid fa-star" /> {currentHero.vote_average.toFixed(1)}
                  </span>
                )}
              </div>

              <h1 className="pd-hero-title">{currentHero.title || currentHero.name}</h1>

              <p className="pd-hero-desc">{currentHero.overview}</p>

              <div className="pd-hero-actions">
                <button
                  type="button"
                  className="pd-btn pd-btn-primary"
                  onClick={() => {
                    if (mediaType === 'tv') navigate(`/play?type=tv&id=${currentHero.id}&s=1&e=1`);
                    else navigate(`/play?type=movie&id=${currentHero.id}`);
                  }}
                >
                  <i className="fa-solid fa-play" /> Watch Now
                </button>
                <button
                  type="button"
                  className="pd-btn pd-btn-glass"
                  onClick={() => navigate(`/${mediaType}/${currentHero.id}`)}
                >
                  <i className="fa-solid fa-circle-info" /> More Info
                </button>
              </div>
            </div>
          ) : (
            <div className="pd-hero-inner">
              <div className="pd-skeleton" style={{ width: 160, height: 28, borderRadius: 999, marginBottom: 16 }} />
              <div className="pd-skeleton" style={{ width: 460, maxWidth: '90%', height: 56, borderRadius: 12, marginBottom: 16 }} />
              <div className="pd-skeleton" style={{ width: 520, maxWidth: '95%', height: 64, borderRadius: 12 }} />
            </div>
          )}
        </div>

        <div className="pd-hero-dots">
          {heroItems.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Slide ${i + 1}`}
              className={`pd-hero-dot${i === heroIndex ? ' active' : ''}`}
              onClick={() => setHeroIndex(i)}
            />
          ))}
        </div>
      </section>

      <main className="pd-main-stack">
        {continueWatching.length > 0 && (
          <Carousel title="Continue Watching" items={continueWatching} showOverlay variant="wide" />
        )}
        <Carousel title="Top Rated Movies" items={platters.topMovies} loading={plattersLoading} />
        <Carousel title="Top Rated Series" items={platters.topTv} loading={plattersLoading} />
        <Carousel title="Trending Today" items={platters.trending} loading={plattersLoading} />
        <Carousel title="Timeless Classics" items={platters.classics} loading={plattersLoading} />
      </main>

      <Footer />
    </div>
  );
}
