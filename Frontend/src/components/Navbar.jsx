import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { searchMulti, imgPoster, prefetchMedia } from '../utils/tmdb';

export default function Navbar() {
  const user = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [spotlight, setSpotlight] = useState([]);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const navRef = useRef(null);
  const dropdownRef = useRef(null);
  const searchBoxRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSpotlightOpen(false);
      }
      if (navRef.current && !navRef.current.contains(e.target)) {
        setMobileSearchOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setMobileSearchOpen(true);
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSpotlightOpen(false);
        setDropdownOpen(false);
        setMobileSearchOpen(false);
        searchInputRef.current?.blur();
      }
    };
    document.addEventListener('click', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSpotlight([]);
      setSpotlightOpen(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchMulti(trimmed, controller.signal)
        .then((data) => {
          const filtered = (data.results || [])
            .filter((i) => (i.media_type === 'movie' || i.media_type === 'tv') && (i.title || i.name))
            .slice(0, 6);
          setSpotlight(filtered);
          setSpotlightOpen(filtered.length > 0);
        })
        .catch(() => {});
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const submitSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSpotlightOpen(false);
    setMobileSearchOpen(false);
    navigate(`/search?query=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header className={`pd-nav-wrap${scrolled ? ' scrolled' : ''}`}>
      <nav ref={navRef} className={`pd-nav${mobileSearchOpen ? ' mobile-search-open' : ''}`}>
        <Link className="pd-brand" to="/" aria-label="Paradime Home">
          <img src="/assets/logo.png" alt="Paradime" />
        </Link>

        <div className="pd-search-box" ref={searchBoxRef}>
          <form className="pd-search-form" role="search" onSubmit={submitSearch}>
            <button
              type="button"
              className="pd-search-back"
              aria-label="Close search"
              onClick={() => {
                setMobileSearchOpen(false);
                setSpotlightOpen(false);
              }}
            >
              <i className="fa-solid fa-arrow-left" />
            </button>
            <i className="fa-solid fa-magnifying-glass pd-search-icon" />
            <input
              ref={searchInputRef}
              className="pd-search-input"
              type="search"
              placeholder="Search movies, series..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => spotlight.length > 0 && setSpotlightOpen(true)}
            />
            {query ? (
              <button
                className="pd-search-clear"
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  setSpotlight([]);
                  setSpotlightOpen(false);
                }}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            ) : (
              <span className="pd-kbd">/</span>
            )}
          </form>

          {spotlightOpen && spotlight.length > 0 && (
            <div className="pd-spotlight">
              {spotlight.map((item) => {
                const title = item.title || item.name;
                const year = (item.release_date || item.first_air_date || '').slice(0, 4);
                return (
                  <div
                    key={`${item.media_type}-${item.id}`}
                    className="pd-spotlight-item"
                    onMouseEnter={() => prefetchMedia(item.media_type, item.id)}
                    onClick={() => {
                      setSpotlightOpen(false);
                      setMobileSearchOpen(false);
                      navigate(`/${item.media_type}/${item.id}`);
                    }}
                  >
                    <img
                      className="pd-spotlight-thumb"
                      src={imgPoster(item.poster_path, 'w92')}
                      alt={title}
                      loading="lazy"
                    />
                    <div className="pd-spotlight-meta">
                      <div className="pd-spotlight-title">{title}</div>
                      <div className="pd-spotlight-sub">
                        <span className="pd-type-chip">{item.media_type === 'tv' ? 'Series' : 'Movie'}</span>
                        {year && <span>{year}</span>}
                        {item.vote_average > 0 && (
                          <span>
                            <i className="fa-solid fa-star" style={{ color: '#fbbf24', marginRight: 3 }} />
                            {item.vote_average.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div
                className="pd-spotlight-footer"
                onClick={() => {
                  setSpotlightOpen(false);
                  setMobileSearchOpen(false);
                  navigate(`/search?query=${encodeURIComponent(query.trim())}`);
                }}
              >
                See all results for "{query.trim()}" <i className="fa-solid fa-arrow-right" />
              </div>
            </div>
          )}
        </div>

        <div className="pd-nav-actions">
          <button
            type="button"
            className="pd-search-toggle"
            aria-label="Open search"
            onClick={() => setMobileSearchOpen(true)}
          >
            <i className="fa-solid fa-magnifying-glass" />
          </button>
          <a
            className="pd-github-pill"
            href="https://github.com/iamvetruvian/paradime"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="pd-star-emoji" aria-hidden="true">⭐</span>
            <span className="pd-github-label">Star on GitHub</span>
          </a>
          {user === undefined ? null : user && user.photos?.length > 0 ? (
            <div className="pd-profile-wrap" ref={dropdownRef}>
              <button
                type="button"
                className="pd-avatar-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setDropdownOpen((o) => !o);
                }}
              >
                <img src={user.photos[0].value} alt="Profile" referrerPolicy="no-referrer" />
                <i className="fa-solid fa-chevron-down" style={{ fontSize: '0.72rem', opacity: 0.75 }} />
              </button>
              {dropdownOpen && (
                <div className="pd-dropdown">
                  <button
                    type="button"
                    className="pd-dropdown-item"
                    onClick={() => {
                      setDropdownOpen(false);
                      navigate('/history');
                    }}
                  >
                    <i className="fa-solid fa-clock-rotate-left" /> Watch History
                  </button>
                  <div className="pd-dropdown-sep" />
                  <a className="pd-dropdown-item danger" href="/logout">
                    <i className="fa-solid fa-arrow-right-from-bracket" /> Logout
                  </a>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="pd-login-btn"
              aria-label="Sign In"
              onClick={() => (window.location.href = '/auth/google')}
            >
              <i className="fa-solid fa-circle-user" />
              <span className="pd-login-label">Sign In</span>
            </button>
          )}
        </div>
      </nav>
    </header>
  );
}
