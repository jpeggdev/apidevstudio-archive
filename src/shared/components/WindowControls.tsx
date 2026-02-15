import React from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';

const buttonBase: React.CSSProperties = {
  width: 32,
  height: 28,
  border: 'none',
  background: 'none',
  color: 'var(--text-1)',
  fontSize: 11,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  borderRadius: 0,
  padding: 0,
};

export function WindowControls() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', marginLeft: 4 }}>
      <button
        style={buttonBase}
        onClick={() => getCurrentWindow().minimize()}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--bg-hover)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'none';
        }}
        aria-label="Minimize"
      >
        ─
      </button>
      <button
        style={buttonBase}
        onClick={() => getCurrentWindow().toggleMaximize()}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--bg-hover)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'none';
        }}
        aria-label="Maximize"
      >
        □
      </button>
      <button
        style={buttonBase}
        onClick={() => getCurrentWindow().close()}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--red)';
          e.currentTarget.style.color = 'white';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'none';
          e.currentTarget.style.color = 'var(--text-1)';
        }}
        aria-label="Close"
      >
        ×
      </button>
    </div>
  );
}
