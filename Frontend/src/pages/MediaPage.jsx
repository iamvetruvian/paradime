import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function MediaPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  const [barVisible, setBarVisible] = useState(true);
  const hideTimerRef = useRef(null);

  const type = searchParams.get('type');
  const id = searchParams.get('id');
  const season = searchParams.get('s');
  const episode = searchParams.get('e');
  const url = searchParams.get('url');

  let iframeSrc = '';
  if (type === 'movie' && id) {
    iframeSrc = `https://vidsrc.sh/embed/movie/${encodeURIComponent(id)}?autoplay=1`;
  } else if (type === 'tv' && id && season && episode) {
    iframeSrc = `https://vidsrc.sh/embed/tv/${encodeURIComponent(id)}/${encodeURIComponent(season)}/${encodeURIComponent(episode)}?autoplay=1&autonext=1`;
  } else if (url) {
    iframeSrc = decodeURIComponent(url);
  }

  useEffect(() => {
    const showBar = () => {
      setBarVisible(true);
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => setBarVisible(false), 3000);
    };
    showBar();
    window.addEventListener('mousemove', showBar, { passive: true });
    return () => {
      clearTimeout(hideTimerRef.current);
      window.removeEventListener('mousemove', showBar);
    };
  }, []);

  useEffect(() => {
    const handler = (event) => {
      try {
        const parsed = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (parsed?.type === 'PLAYER_EVENT' && parsed.data) {
          const { player_info, player_status, player_progress, player_duration } = parsed.data;
          if (['playing', 'paused', 'completed', 'seeked'].includes(player_status)) {
            const tmdbId = player_info?.tmdb ?? id;
            const mediaType = player_info?.mediaType ?? type;
            const resolvedSeason = player_info?.season ?? season;
            const resolvedEpisode = player_info?.episode ?? episode;
            const currentTime = Number(player_progress) || 0;
            const duration = Number(player_duration) || 0;
            const progress = duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;
            fetch('/api/history', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                tmdbId,
                mediaType,
                season: resolvedSeason,
                episode: resolvedEpisode,
                progress,
                currentTime,
                duration,
              }),
            }).catch(console.error);
          }
        }
      } catch (e) {}
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [id, type, season, episode]);

  const handleBack = () => {
    if ((type === 'movie' || type === 'tv') && id) {
      navigate(`/${type}/${encodeURIComponent(id)}`);
    } else {
      navigate('/');
    }
  };

  const styles = {
    body: { margin: 0, padding: 0, width: '100%', height: '100vh', background: '#05060a', overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative' },
    topBar: {
      position: 'absolute',
      top: 18,
      left: 20,
      zIndex: 20,
      opacity: barVisible ? 1 : 0,
      transform: barVisible ? 'translateY(0)' : 'translateY(-8px)',
      transition: 'opacity 0.3s ease, transform 0.3s ease',
      pointerEvents: barVisible ? 'auto' : 'none',
    },
    backBtn: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      padding: '9px 18px',
      borderRadius: 999,
      background: 'rgba(10, 12, 20, 0.76)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      border: '1px solid rgba(255, 255, 255, 0.16)',
      color: '#f8fafc',
      fontSize: '0.95rem',
      fontWeight: 600,
      cursor: 'pointer',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
    },
  };

  if (!iframeSrc) {
    return (
      <div style={styles.body}>
        <div style={{ ...styles.topBar, opacity: 1, pointerEvents: 'auto', transform: 'none' }}>
          <button type="button" onClick={handleBack} style={styles.backBtn}>
            <i className="fa-solid fa-arrow-left" /> Back
          </button>
        </div>
        <h2 style={{ color: 'white', textAlign: 'center', marginTop: '20%', fontFamily: 'sans-serif' }}>
          Invalid Media Parameters. Return to the previous page.
        </h2>
      </div>
    );
  }

  return (
    <div style={styles.body}>
      <div style={styles.topBar}>
        <button type="button" onClick={handleBack} style={styles.backBtn}>
          <i className="fa-solid fa-arrow-left" /> Back
        </button>
      </div>
      <iframe
        ref={iframeRef}
        src={iframeSrc}
        style={{ width: '100%', height: '100%', border: 'none' }}
        allowFullScreen
        allow="autoplay; fullscreen"
        title="Media Player"
      />
    </div>
  );
}
