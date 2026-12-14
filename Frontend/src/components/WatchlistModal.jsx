import React, { useState, useEffect } from 'react';

export default function WatchlistModal({ isOpen, onClose, tmdbId, mediaType, mediaTitle }) {
  const [watchlists, setWatchlists] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setCreating(false);
      setNewName('');
      loadWatchlists();
    }
  }, [isOpen]);

  const loadWatchlists = async () => {
    try {
      const res = await fetch('/api/watchlists?t=' + Date.now(), { cache: 'no-store' });
      const data = await res.json();
      setWatchlists(
        (Array.isArray(data) ? data : []).map((list) => ({
          ...list,
          _checked: Boolean(list.items?.some((i) => i.tmdbId == tmdbId && i.mediaType == mediaType)),
        })),
      );
    } catch {}
  };

  const createWatchlist = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    await fetch('/api/watchlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmed }),
    });
    setNewName('');
    setCreating(false);
    await loadWatchlists();
  };

  const handleDone = async () => {
    const checked = watchlists.filter((l) => l._checked);
    const listIds = checked.map((l) => l._id);
    const listNames = checked.map((l) => l.name);
    onClose();
    if (listIds.length > 0) {
      await fetch('/api/watchlists/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listIds, tmdbId, mediaType }),
      });
      const listText = listNames.length <= 4 ? listNames.join(', ') : listNames.slice(0, 4).join(', ') + ' ...';
      setToast(`${mediaTitle} added to ${listText}`);
      setTimeout(() => setToast(null), 3500);
    }
  };

  const toggle = (id) => {
    setWatchlists((wls) => wls.map((w) => (w._id === id ? { ...w, _checked: !w._checked } : w)));
  };

  const filtered = watchlists.filter((w) => w.name.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <>
      {isOpen && (
        <div
          className="pd-modal-overlay"
          onClick={(e) => e.target.classList.contains('pd-modal-overlay') && onClose()}
        >
          <div className="pd-modal-card">
            <div className="pd-modal-head">
              <h3>Add to Watchlist</h3>
              <button type="button" className="pd-icon-btn" style={{ width: 34, height: 34 }} onClick={onClose}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="pd-modal-body">
              <input
                type="text"
                className="pd-input"
                placeholder="Search watchlists..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              {creating && (
                <form onSubmit={createWatchlist} style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="pd-input"
                    placeholder="New watchlist name..."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" className="pd-btn pd-btn-primary" style={{ padding: '8px 16px', fontSize: '0.86rem' }}>
                    Create
                  </button>
                </form>
              )}

              <div className="pd-watchlist-items">
                {filtered.length === 0 && (
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '8px 0' }}>
                    No watchlists found.
                  </p>
                )}
                {filtered.map((list) => (
                  <label key={list._id} className="pd-watchlist-row">
                    <input
                      type="checkbox"
                      checked={Boolean(list._checked)}
                      onChange={() => toggle(list._id)}
                    />
                    <span>{list.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="pd-modal-foot">
              <button
                type="button"
                className="pd-btn pd-btn-glass"
                style={{ padding: '9px 16px', fontSize: '0.88rem' }}
                onClick={() => setCreating((c) => !c)}
              >
                <i className="fa-solid fa-plus" /> New Watchlist
              </button>
              <button
                type="button"
                className="pd-btn pd-btn-primary"
                style={{ padding: '9px 20px', fontSize: '0.88rem' }}
                onClick={handleDone}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="pd-toast">{toast}</div>}
    </>
  );
}
