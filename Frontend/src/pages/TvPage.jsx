import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Carousel from '../components/Carousel';
import Footer from '../components/Footer';
import WatchlistModal from '../components/WatchlistModal';
import useAuth from '../hooks/useAuth';
import {
  getMediaDetails,
  getSeasonEpisodes,
  imgBackdrop,
  imgProfile,
  imgStill,
} from '../utils/tmdb';

function TvSkeleton() {
  return (
    <div className="cinema-shell">
      <Navbar />
      <div className="pd-detail-hero">
        <div className="pd-skeleton" style={{ position: 'absolute', inset: 0, opacity: 0.45 }} />
        <div className="pd-detail-vignette" />
      </div>
      <div className="pd-detail-body single-col">
        <div>
          <div className="pd-skeleton" style={{ width: '45%', height: 40, borderRadius: 10, marginBottom: 20 }} />
          <div className="pd-skeleton" style={{ width: '100%', height: 140, borderRadius: 14 }} />
        </div>
      </div>
    </div>
  );
}

export default function TvPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuth();

  const [show, setShow] = useState(null);
  const [backdropSrc, setBackdropSrc] = useState('');
  const [trailerKey, setTrailerKey] = useState(null);
  const [trailerReady, setTrailerReady] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [selectedSeason, setSelectedSeason] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [episodesLoading, setEpisodesLoading] = useState(true);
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
    setShow(null);
    setTrailerKey(null);
    setTrailerReady(false);
    setSelectedSeason(null);
    setEpisodes([]);

    getMediaDetails('tv', id)
      .then((s) => {
        if (!active) return;
        setShow(s);
        if (s.backdrop_path) {
          const low = imgBackdrop(s.backdrop_path, 'w300');
          const high = imgBackdrop(s.backdrop_path, 'w1280');
          setBackdropSrc(low);
          const hd = new Image();
          hd.src = high;
          hd.onload = () => active && setBackdropSrc(high);
        }
        const trailer = s.videos?.results?.find((v) => v.type === 'Trailer' && v.site === 'YouTube');
        if (trailer) setTrailerKey(trailer.key);
        const firstSeason = s.seasons?.find((se) => se.season_number !== 0)?.season_number || 1;
        setSelectedSeason(firstSeason);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, [id, navigate]);

  useEffect(() => {
    if (!selectedSeason) return;
    let active = true;
    setEpisodesLoading(true);
    getSeasonEpisodes(id, selectedSeason)
      .then((data) => {
        if (active) {
          setEpisodes(data.episodes || []);
          setEpisodesLoading(false);
        }
      })
      .catch(() => active && setEpisodesLoading(false));
    return () => {
      active = false;
    };
  }, [id, selectedSeason]);

  useEffect(() => {
    if (!user?.id) return;
    fetch('/api/bookmarks')
      .then((r) => r.json())
      .then((bm) => setBookmarked(bm.some((b) => b.tmdbId == id && b.mediaType === 'tv')))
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
        body: JSON.stringify({ tmdbId: id, mediaType: 'tv' }),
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

  if (!show) return <TvSkeleton />;

  const seasons = show.seasons?.filter((s) => s.season_number !== 0) || [];
  const cast = show.credits?.cast?.filter((a) => a.profile_path).slice(0, 18) || [];
  const similar = show.recommendations?.results?.map((i) => ({ ...i, type: 'tv' })) || [];
  const firstYear = (show.first_air_date || '').slice(0, 4);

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
          <div>
            <h1 className="pd-detail-title">{show.name || show.original_name}</h1>
            <div className="pd-stat-row" style={{ marginTop: 14, marginBottom: 0 }}>
              {firstYear && (
                <span>
                  <i className="fa-regular fa-calendar" /> {firstYear}
                </span>
              )}
              {seasons.length > 0 && (
                <span>
                  <i className="fa-solid fa-layer-group" /> {seasons.length} Season{seasons.length > 1 ? 's' : ''}
                </span>
              )}
              {show.vote_average > 0 && (
                <span>
                  <i className="fa-solid fa-star" style={{ color: '#fbbf24' }} /> {show.vote_average.toFixed(1)} / 10
                </span>
              )}
            </div>
          </div>

          <div className="pd-detail-actions">
            <button
              type="button"
              className="pd-btn pd-btn-primary"
              onClick={() => navigate(`/play?type=tv&id=${id}&s=${selectedSeason || 1}&e=1`)}
            >
              <i className="fa-solid fa-play" /> Watch S{selectedSeason || 1} E1
            </button>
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

      <main className="pd-detail-body single-col">
        <div>
          {show.genres?.length > 0 && (
            <div className="pd-meta-pills">
              {show.genres.map((g) => (
                <span key={g.id} className="pd-genre-pill">
                  {g.name}
                </span>
              ))}
            </div>
          )}

          {show.overview && (
            <>
              <h2 className="pd-section-head">
                <span className="pd-platter-bar" /> Synopsis
              </h2>
              <p className="pd-overview-text">{show.overview}</p>
            </>
          )}

          <h2 className="pd-section-head" style={{ marginTop: 34 }}>
            <span className="pd-platter-bar" /> Episodes
          </h2>

          {seasons.length > 0 && (
            <div className="pd-season-tabs">
              {seasons.map((s) => (
                <button
                  key={s.season_number}
                  type="button"
                  className={`pd-season-pill${selectedSeason === s.season_number ? ' active' : ''}`}
                  onClick={() => setSelectedSeason(s.season_number)}
                >
                  Season {s.season_number}
                </button>
              ))}
            </div>
          )}

          <div className="pd-episodes-list">
            {episodesLoading
              ? Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="pd-episode-card pd-skeleton" style={{ height: 118 }} />
                ))
              : episodes.map((ep) => (
                  <div
                    key={ep.id}
                    className="pd-episode-card"
                    onClick={() => navigate(`/play?type=tv&id=${id}&s=${selectedSeason}&e=${ep.episode_number}`)}
                  >
                    <div className="pd-episode-thumb-wrap">
                      <img
                        src={ep.still_path ? imgStill(ep.still_path) : '/assets/bg.jpg'}
                        loading="lazy"
                        decoding="async"
                        alt={ep.name}
                      />
                      <div className="pd-episode-play">
                        <i className="fa-solid fa-play" />
                      </div>
                    </div>
                    <div className="pd-episode-meta">
                      <div className="pd-episode-num">
                        Episode {String(ep.episode_number).padStart(2, '0')}
                        {ep.runtime ? ` • ${ep.runtime}m` : ''}
                      </div>
                      <div className="pd-episode-title">{ep.name}</div>
                      <div className="pd-episode-overview">{ep.overview || 'No overview available.'}</div>
                    </div>
                  </div>
                ))}
          </div>

          {cast.length > 0 && (
            <>
              <h2 className="pd-section-head" style={{ marginTop: 38 }}>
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
        mediaType="tv"
        mediaTitle={show.name || show.original_name}
      />
    </div>
  );
}
