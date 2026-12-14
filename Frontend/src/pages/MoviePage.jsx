import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Carousel from '../components/Carousel';
import Footer from '../components/Footer';
import WatchlistModal from '../components/WatchlistModal';
import useAuth from '../hooks/useAuth';
import { getMediaDetails, imgBackdrop, imgPoster, imgProfile } from '../utils/tmdb';

function MovieSkeleton() {
  return (
    <div className="cinema-shell">
      <Navbar />
      <div className="pd-detail-hero">
        <div className="pd-skeleton" style={{ position: 'absolute', inset: 0, opacity: 0.45 }} />
        <div className="pd-detail-vignette" />
      </div>
      <div className="pd-detail-body">
        <div className="pd-aside">
          <div className="pd-poster-frame pd-skeleton" />
        </div>
        <div>
          <div className="pd-skeleton" style={{ width: '55%', height: 40, borderRadius: 10, marginBottom: 20 }} />
          <div className="pd-skeleton" style={{ width: '100%', height: 110, borderRadius: 12 }} />
        </div>
      </div>
    </div>
  );
}

export default function MoviePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuth();

  const [movie, setMovie] = useState(null);
  const [backdropSrc, setBackdropSrc] = useState('');
  const [posterSrc, setPosterSrc] = useState('');
  const [trailerKey, setTrailerKey] = useState(null);
  const [trailerReady, setTrailerReady] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [bookmarked, setBookmarked] = useState(false);
  const [watchlistOpen, setWatchlistOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 640px)').matches);
  const iframeRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!id) {
      navigate('/');
      return;
    }
    let active = true;
    setMovie(null);
    setTrailerKey(null);
    setTrailerReady(false);

    getMediaDetails('movie', id)
      .then((m) => {
        if (!active) return;
        setMovie(m);

        if (m.backdrop_path) {
          const low = imgBackdrop(m.backdrop_path, 'w300');
          const high = imgBackdrop(m.backdrop_path, 'w1280');
          setBackdropSrc(low);
          const hd = new Image();
          hd.src = high;
          hd.onload = () => active && setBackdropSrc(high);
        }
        if (m.poster_path) {
          setPosterSrc(imgPoster(m.poster_path, 'w500'));
        }
        const trailer = m.videos?.results?.find((v) => v.type === 'Trailer' && v.site === 'YouTube');
        if (trailer) setTrailerKey(trailer.key);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, [id, navigate]);

  useEffect(() => {
    if (!user?.id) return;
    fetch('/api/bookmarks')
      .then((r) => r.json())
      .then((bm) => setBookmarked(bm.some((b) => b.tmdbId == id && b.mediaType === 'movie')))
      .catch(() => {});
  }, [user, id]);

  const toggleBookmark = async () => {
    if (!user) {
      window.location.href = '/auth/google';
      return;
    }
    const next = !bookmarked;
    setBookmarked(next);
    try {
      await fetch('/api/bookmarks', {
        method: next ? 'POST' : 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tmdbId: id, mediaType: 'movie' }),
      });
    } catch {
      setBookmarked(!next);
    }
  };

  const toggleMute = () => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    if (isMuted) {
      iframe.contentWindow.postMessage('{"event":"command","func":"unMute","args":""}', '*');
      iframe.contentWindow.postMessage('{"event":"command","func":"setVolume","args":[100]}', '*');
    } else {
      iframe.contentWindow.postMessage('{"event":"command","func":"mute","args":""}', '*');
    }
    setIsMuted((m) => !m);
  };

  if (!movie) return <MovieSkeleton />;

  const cast = movie.credits?.cast?.filter((a) => a.profile_path).slice(0, 18) || [];
  const similar = movie.recommendations?.results?.map((i) => ({ ...i, type: 'movie' })) || [];

  return (
    <div className="cinema-shell">
      <Navbar />

      <section className="pd-detail-hero">
        {backdropSrc && (
          <img className="pd-detail-backdrop" src={backdropSrc} alt="" fetchPriority="high" />
        )}
        {trailerKey && !isMobile && (
          <iframe
            ref={iframeRef}
            src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&disablekb=1&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&loop=1&playlist=${trailerKey}`}
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%,-50%)',
              width: '100vw',
              height: '56.25vw',
              minHeight: '100%',
              minWidth: '177.77vh',
              zIndex: 1,
              pointerEvents: 'none',
              border: 'none',
              opacity: trailerReady ? 1 : 0,
              transition: 'opacity 1.2s ease',
            }}
            allow="autoplay; encrypted-media"
            title="Trailer"
            onLoad={() => setTimeout(() => setTrailerReady(true), 1200)}
          />
        )}
        <div className="pd-detail-vignette" />

        <div className="pd-detail-hero-inner">
          <h1 className="pd-detail-title">{movie.title || movie.original_title}</h1>
          <div className="pd-detail-actions">
            <button
              type="button"
              className={`pd-icon-btn${bookmarked ? ' active' : ''}`}
              title="Bookmark"
              onClick={toggleBookmark}
            >
              <i className={`fa-${bookmarked ? 'solid' : 'regular'} fa-bookmark`} />
            </button>
            <button
              type="button"
              className="pd-icon-btn"
              title="Add to Watchlist"
              onClick={() => {
                if (!user) {
                  window.location.href = '/auth/google';
                  return;
                }
                setWatchlistOpen(true);
              }}
            >
              <i className="fa-solid fa-plus" />
            </button>
            {trailerKey && !isMobile && (
              <button type="button" className="pd-icon-btn" title="Mute/Unmute Trailer" onClick={toggleMute}>
                <i className={`fa-solid fa-volume-${isMuted ? 'xmark' : 'high'}`} />
              </button>
            )}
          </div>
        </div>
      </section>

      <main className="pd-detail-body">
        <aside className="pd-aside">
          <div className="pd-poster-frame">
            <img src={posterSrc || '/assets/bg.jpg'} alt={movie.title || movie.original_title} />
          </div>
          <button
            type="button"
            className="pd-btn pd-btn-primary"
            style={{ width: '100%' }}
            onClick={() => navigate(`/play?type=movie&id=${id}`)}
          >
            <i className="fa-solid fa-play" /> Watch Now
          </button>
        </aside>

        <div>
          <div className="pd-meta-pills">
            {movie.origin_country?.map((code) => (
              <img
                key={code}
                src={`https://cdn.jsdelivr.net/npm/country-flag-icons@1.5.5/3x2/${code}.svg`}
                height={18}
                alt={code}
                style={{ borderRadius: 3 }}
              />
            ))}
            {movie.genres?.map((g) => (
              <span key={g.id} className="pd-genre-pill">
                {g.name}
              </span>
            ))}
          </div>

          <div className="pd-stat-row">
            {movie.release_date && (
              <span>
                <i className="fa-regular fa-calendar" /> {movie.release_date}
              </span>
            )}
            {movie.runtime > 0 && (
              <span>
                <i className="fa-regular fa-clock" /> {movie.runtime} min
              </span>
            )}
            {movie.vote_average > 0 && (
              <span>
                <i className="fa-solid fa-star" style={{ color: '#fbbf24' }} /> {movie.vote_average.toFixed(1)} / 10
              </span>
            )}
          </div>

          {movie.tagline && <div className="pd-tagline">"{movie.tagline}"</div>}

          <h2 className="pd-section-head">
            <span className="pd-platter-bar" /> Synopsis
          </h2>
          <p className="pd-overview-text">{movie.overview}</p>

          {cast.length > 0 && (
            <>
              <h2 className="pd-section-head">
                <span className="pd-platter-bar" /> Cast
              </h2>
              <div className="pd-cast-strip">
                {cast.map((actor) => (
                  <div
                    key={actor.id}
                    className="pd-cast-card"
                    onClick={() =>
                      window.open(`https://www.google.com/search?q=${encodeURIComponent(actor.name)}`, '_blank')
                    }
                  >
                    <img src={imgProfile(actor.profile_path)} loading="lazy" decoding="async" alt={actor.name} />
                    <div className="pd-cast-info">
                      <div className="pd-cast-name">{actor.name}</div>
                      <div className="pd-cast-role">{actor.character}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </main>

      {similar.length > 0 && (
        <div className="pd-main-stack" style={{ marginTop: 0 }}>
          <Carousel title="More Like This" items={similar} />
        </div>
      )}

      <Footer />

      <WatchlistModal
        isOpen={watchlistOpen}
        onClose={() => setWatchlistOpen(false)}
        tmdbId={id}
        mediaType="movie"
        mediaTitle={movie.title || movie.original_title}
      />
    </div>
  );
}
