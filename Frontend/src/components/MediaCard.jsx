import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { imgPoster, prefetchMedia } from '../utils/tmdb';

export default function MediaCard({ item, showOverlay = false, variant = 'poster' }) {
  const navigate = useNavigate();
  const hoverTimerRef = useRef(null);

  const mediaType = item.type || item.mediaType || item.media_type || (item.title ? 'movie' : 'tv');
  const mediaId = item.id || item.tmdbId;
  const title = item.overlayTitle || item.title || item.name || '';
  const year = (item.release_date || item.first_air_date || '').slice(0, 4);
  const src = item.imgUrl || imgPoster(item.poster_path, 'w342');

  const handleClick = () => {
    if (item.playUrl) {
      navigate(item.playUrl);
    } else if (mediaId) {
      navigate(`/${mediaType}/${mediaId}`);
    }
  };

  const handleMouseEnter = () => {
    if (item.playUrl || !mediaId) return;
    hoverTimerRef.current = setTimeout(() => {
      prefetchMedia(mediaType, mediaId);
    }, 120);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  return (
    <div
      className={`pd-card${variant === 'wide' ? ' wide' : ''}`}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <img
        className="pd-card-img"
        src={src}
        alt={title}
        loading="lazy"
        decoding="async"
        onError={(e) => {
          e.currentTarget.src = '/assets/bg.jpg';
        }}
      />

      {!showOverlay && item.vote_average > 0 && (
        <div className="pd-card-rating">
          <i className="fa-solid fa-star" />
          {item.vote_average.toFixed(1)}
        </div>
      )}

      {showOverlay ? (
        <div className="pd-card-overlay">
          <div className="pd-card-overlay-title">{title}</div>
          {item.progress != null && (
            <div className="pd-progress-track">
              <div className="pd-progress-fill" style={{ width: `${item.progress}%` }} />
            </div>
          )}
        </div>
      ) : (
        <div className="pd-card-hover">
          <div className="pd-card-play">
            <i className="fa-solid fa-play" />
          </div>
          {title && <div className="pd-card-title">{title}</div>}
          {(year || mediaType) && (
            <div className="pd-card-sub">
              {mediaType === 'tv' ? 'Series' : 'Movie'}
              {year ? ` • ${year}` : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
