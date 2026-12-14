import React from 'react';

export default function Footer() {
  return (
    <footer className="pd-footer">
      <div className="pd-footer-inner">
        <div>
          Made with <i className="fa-solid fa-heart" style={{ color: 'var(--accent)' }} /> by Vetruvian
        </div>
        <div>
          <i className="fa-regular fa-copyright" /> 2025–26 Paradime. All Rights Reserved.
        </div>
      </div>
    </footer>
  );
}
