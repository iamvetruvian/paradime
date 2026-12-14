export const TMDB_KEY = 'f29892040fcd94a66373b8170211ae55';
export const TMDB_BASE = 'https://api.themoviedb.org/3';

export const imgPoster = (path, size = 'w342') =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : '/assets/bg.jpg';

export const imgBackdrop = (path, size = 'w1280') =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : '';

export const imgProfile = (path) =>
  path ? `https://image.tmdb.org/t/p/w185${path}` : '';

export const imgStill = (path) =>
  path ? `https://image.tmdb.org/t/p/w500${path}` : '';

const memoryCache = new Map();
const STORAGE_PREFIX = 'paradime_tmdb_v1:';
const DEFAULT_TTL_MS = 10 * 60 * 1000;

function readSessionCache(key, ttlMs) {
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > ttlMs) {
      sessionStorage.removeItem(STORAGE_PREFIX + key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSessionCache(key, data) {
  try {
    sessionStorage.setItem(
      STORAGE_PREFIX + key,
      JSON.stringify({ ts: Date.now(), data }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetches JSON with in-memory promise deduplication and sessionStorage TTL caching.
 */
export function cachedFetch(url, ttlMs = DEFAULT_TTL_MS, options = {}) {
  if (!options.signal) {
    const mem = memoryCache.get(url);
    if (mem) {
      if (mem.promise) return mem.promise;
      if (Date.now() - mem.ts < ttlMs) return Promise.resolve(mem.data);
    }

    const stored = readSessionCache(url, ttlMs);
    if (stored) {
      memoryCache.set(url, { ts: Date.now(), data: stored });
      return Promise.resolve(stored);
    }
  }

  const promise = fetch(url, options)
    .then((res) => {
      if (!res.ok) throw new Error(`TMDB HTTP ${res.status}`);
      return res.json();
    })
    .then((data) => {
      if (!options.signal) {
        memoryCache.set(url, { ts: Date.now(), data });
        writeSessionCache(url, data);
      }
      return data;
    })
    .catch((err) => {
      if (!options.signal) memoryCache.delete(url);
      throw err;
    });

  if (!options.signal) {
    memoryCache.set(url, { ts: Date.now(), promise });
  }
  return promise;
}

export function getTrending() {
  if (window.__tmdb_trending) return window.__tmdb_trending;
  return cachedFetch(`${TMDB_BASE}/trending/all/day?api_key=${TMDB_KEY}`);
}

export function getTopMovies() {
  if (window.__tmdb_top_movies) return window.__tmdb_top_movies;
  return cachedFetch(`${TMDB_BASE}/movie/top_rated?api_key=${TMDB_KEY}`);
}

export function getTopTv() {
  if (window.__tmdb_top_tv) return window.__tmdb_top_tv;
  return cachedFetch(`${TMDB_BASE}/tv/top_rated?api_key=${TMDB_KEY}`);
}

export function getClassics() {
  if (window.__tmdb_classics) return window.__tmdb_classics;
  return cachedFetch(
    `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_count.gte=5000&primary_release_date.lte=1995-01-01`,
  );
}

/**
 * Fetches full movie or TV details + credits + videos + recommendations in one request.
 */
export function getMediaDetails(type, id) {
  const safeType = type === 'tv' ? 'tv' : 'movie';
  return cachedFetch(
    `${TMDB_BASE}/${safeType}/${id}?api_key=${TMDB_KEY}&append_to_response=credits,videos,recommendations`,
  );
}

export function getSeasonEpisodes(tvId, seasonNumber) {
  return cachedFetch(
    `${TMDB_BASE}/tv/${tvId}/season/${seasonNumber}?api_key=${TMDB_KEY}`,
  );
}

export function getEpisodeDetails(tvId, season, episode) {
  return cachedFetch(
    `${TMDB_BASE}/tv/${tvId}/season/${season}/episode/${episode}?api_key=${TMDB_KEY}`,
  );
}

export function searchMulti(query, signal) {
  return cachedFetch(
    `${TMDB_BASE}/search/multi?api_key=${TMDB_KEY}&query=${encodeURIComponent(query)}`,
    5 * 60 * 1000,
    signal ? { signal } : {},
  );
}

const prefetchedSet = new Set();

/**
 * Warms both API cache and w1280 backdrop image on card hover.
 */
export function prefetchMedia(type, id) {
  if (!type || !id) return;
  const key = `${type}:${id}`;
  if (prefetchedSet.has(key)) return;
  prefetchedSet.add(key);

  getMediaDetails(type, id)
    .then((data) => {
      if (data?.backdrop_path) {
        const img = new Image();
        img.src = imgBackdrop(data.backdrop_path, 'w1280');
      }
    })
    .catch(() => {
      prefetchedSet.delete(key);
    });
}
