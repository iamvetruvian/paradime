import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import HomePage from './pages/HomePage';

const MoviePage = lazy(() => import('./pages/MoviePage'));
const TvPage = lazy(() => import('./pages/TvPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const MediaPage = lazy(() => import('./pages/MediaPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PageFallback() {
  return (
    <div className="cinema-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div
        className="pd-skeleton"
        style={{ width: 64, height: 64, borderRadius: '50%', opacity: 0.5 }}
      />
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/movie/:id" element={<MoviePage />} />
          <Route path="/tv/:id" element={<TvPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/play" element={<MediaPage />} />
          <Route path="/history" element={<HistoryPage />} />
        </Routes>
      </Suspense>
    </>
  );
}
