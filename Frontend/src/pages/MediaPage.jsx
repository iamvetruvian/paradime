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
    window.addEventListener('touchstart', showBar, { passive: true });
    return () => {
      clearTimeout(hideTimerRef.current);
      window.removeEventListener('mousemove', showBar);
      window.removeEventListener('touchstart', showBar);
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

  if (!iframeSrc) {
    return (
      <div className="pd-player-shell">
        <div className="pd-player-topbar visible">
          <button type="button" onClick={handleBack} className="pd-player-back">
            <i className="fa-solid fa-arrow-left" /> Back
          </button>
        </div>
        <h2 className="pd-player-error">
          Invalid Media Parameters. Return to the previous page.
        </h2>
      </div>
    );
  }

  return (
    <div className="pd-player-shell">
      <div className={`pd-player-topbar${barVisible ? ' visible' : ''}`}>
        <button type="button" onClick={handleBack} className="pd-player-back">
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
