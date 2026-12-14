import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import MediaCard from '../components/MediaCard';
import Footer from '../components/Footer';
import useAuth from '../hooks/useAuth';
import {
  getMediaDetails,
  getEpisodeDetails,
  imgBackdrop,
  imgPoster,
  imgStill,
} from '../utils/tmdb';

function bucket(lastWatchedAt) {
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const t = today.getTime();
  const day = 86400000;
  const watchTime = new Date(lastWatchedAt).getTime();
  if (watchTime >= t) return 'Today';
  if (watchTime >= t - day) return 'Yesterday';
  if (watchTime >= t - day * 7) return 'This Week';
  if (watchTime >= t - day * 30) return 'This Month';
  return 'Older';
}

export default function HistoryPage() {
  const user = useAuth();
  const [sections, setSections] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    if (user === undefined) return;
    if (!user || !user.id) {
      setStatus('unauth');
      return;
    }

    let active = true;
    fetch('/api/history')
      .then((r) => r.json())
      .then(async (history) => {
        if (!history?.length) {
          if (active) setStatus('empty');
          return;
        }
        history.sort((a, b) => new Date(b.lastWatchedAt) - new Date(a.lastWatchedAt));

        const resolvedList = await Promise.all(
          history.map(async (item) => {
            try {
              const bucketName = bucket(item.lastWatchedAt);
              const progress =
                item.currentTime && item.duration
                  ? Math.min((item.currentTime / item.duration) * 100, 100)
                  : 100;

              if (item.mediaType === 'tv') {
                const [epData, showData] = await Promise.all([
                  getEpisodeDetails(item.tmdbId, item.season, item.episode),
                  getMediaDetails('tv', item.tmdbId),
                ]);
                const imgUrl = epData?.still_path
                  ? imgStill(epData.still_path)
                  : showData?.backdrop_path
                    ? imgBackdrop(showData.backdrop_path, 'w780')
                    : imgPoster(showData?.poster_path, 'w342');
                return {
                  bucketName,
                  item: {
                    id: item.tmdbId,
                    type: 'tv',
                    imgUrl,
                    overlayTitle: `${showData?.name || 'Series'}: S${item.season} · E${item.episode}`,
                    playUrl: `/play?type=tv&id=${item.tmdbId}&s=${item.season}&e=${item.episode}`,
                    progress,
                  },
                };
              }

              const movieData = await getMediaDetails('movie', item.tmdbId);
              const imgUrl = movieData?.backdrop_path
                ? imgBackdrop(movieData.backdrop_path, 'w780')
                : imgPoster(movieData?.poster_path, 'w342');
              return {
                bucketName,
                item: {
                  id: item.tmdbId,
                  type: 'movie',
                  imgUrl,
                  overlayTitle: movieData?.title || 'Movie',
                  playUrl: `/play?type=movie&id=${item.tmdbId}`,
                  progress,
                },
              };
            } catch {
              return null;
            }
          }),
        );

        const grouped = { Today: [], Yesterday: [], 'This Week': [], 'This Month': [], Older: [] };
        for (const entry of resolvedList) {
          if (entry) grouped[entry.bucketName].push(entry.item);
        }

        if (active) {
          setSections(grouped);
          setStatus('done');
        }
      })
      .catch(() => active && setStatus('error'));

    return () => {
      active = false;
    };
  }, [user]);

  return (
    <div className="cinema-shell">
      <Navbar />
      <main className="pd-page-wrap">
        <div className="pd-page-header">
          <h1 className="pd-page-title">Watch History</h1>
        </div>

        {status === 'loading' && (
          <div className="pd-grid-wide">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="pd-card wide pd-skeleton" />
            ))}
          </div>
        )}

        {status === 'unauth' && (
          <div className="pd-empty-state">
            <i className="fa-solid fa-lock" />
            <h2>Sign in to view your watch history</h2>
            <button
              type="button"
              className="pd-btn pd-btn-primary"
              style={{ marginTop: 12 }}
              onClick={() => (window.location.href = '/auth/google')}
            >
              Sign In with Google
            </button>
          </div>
        )}

        {status === 'empty' && (
          <div className="pd-empty-state">
            <i className="fa-solid fa-clock-rotate-left" />
            <h2>Your watch history is empty</h2>
            <p>Movies and episodes you watch will appear here automatically.</p>
          </div>
        )}

        {status === 'error' && (
          <div className="pd-empty-state">
            <i className="fa-solid fa-triangle-exclamation" />
            <h2>Could not load watch history</h2>
          </div>
        )}

        {status === 'done' &&
          sections &&
          Object.entries(sections).map(
            ([name, items]) =>
              items.length > 0 && (
                <section key={name} style={{ marginBottom: 38 }}>
                  <h2 className="pd-section-head" style={{ marginTop: 0 }}>
                    <span className="pd-platter-bar" /> {name}
                  </h2>
                  <div className="pd-grid-wide">
                    {items.map((item, i) => (
                      <MediaCard key={`${item.playUrl}-${i}`} item={item} showOverlay variant="wide" />
                    ))}
                  </div>
                </section>
              ),
          )}
      </main>
      <Footer />
    </div>
  );
}
