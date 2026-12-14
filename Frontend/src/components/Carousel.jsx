import React, { useRef, useState, useEffect, useCallback } from 'react';
import MediaCard from './MediaCard';

export default function Carousel({
  title,
  items = [],
  showOverlay = false,
  variant = 'poster',
  loading = false,
}) {
  const sectionRef = useRef(null);
  const scrollRef = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, items]);

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 12);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 12);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons, { passive: true });
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [items, loading, updateScrollButtons]);

  const scroll = (dir) => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.75, 320);
    el.scrollBy({ left: dir * distance, behavior: 'smooth' });
  };

  if (!loading && (!items || items.length === 0)) return null;

  return (
    <section ref={sectionRef} className={`pd-platter pd-reveal${inView ? ' in-view' : ''}`}>
      <div className="pd-platter-header">
        <h2 className="pd-platter-title">
          <span className="pd-platter-bar" />
          {title}
        </h2>
      </div>
      <div className="pd-carousel-wrap">
        <button
          type="button"
          className={`pd-scroll-btn left${canLeft ? ' visible' : ''}`}
          aria-label={`Scroll ${title} left`}
          onClick={() => scroll(-1)}
        >
          <i className="fa-solid fa-chevron-left" />
        </button>

        <div className="pd-carousel" ref={scrollRef} onScroll={updateScrollButtons}>
          {loading
            ? Array.from({ length: 7 }).map((_, idx) => (
                <div key={idx} className={`pd-card pd-skeleton${variant === 'wide' ? ' wide' : ''}`} />
              ))
            : items.map((item, i) => (
                <MediaCard
                  key={`${item.id || item.tmdbId || i}-${i}`}
                  item={item}
                  showOverlay={showOverlay}
                  variant={variant}
                />
              ))}
        </div>

        <button
          type="button"
          className={`pd-scroll-btn right${canRight ? ' visible' : ''}`}
          aria-label={`Scroll ${title} right`}
          onClick={() => scroll(1)}
        >
          <i className="fa-solid fa-chevron-right" />
        </button>
      </div>
    </section>
  );
}
