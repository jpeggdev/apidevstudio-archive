import React from 'react';
import { tileRegistry } from './tileRegistry';

const tileColors: Record<string, string> = {
  feed: 'var(--accent)',
  inspector: 'var(--green, #4ade80)',
  terminal: 'var(--yellow, #facc15)',
};

interface TilePanelProps {
  id: string;
  flex: number;
}

export function TilePanel({ id, flex }: TilePanelProps) {
  const entry = tileRegistry[id];
  const title = entry?.title ?? id;
  const Component = entry?.component;
  const minimized = flex === 0;

  return (
    <div
      style={{
        flex: minimized ? 'none' : flex,
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          height: 34,
          flexShrink: 0,
          background: 'var(--bg-raised)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 10px',
          gap: 8,
          cursor: 'grab',
          boxSizing: 'border-box',
        }}
      >
        {/* Icon dot */}
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: tileColors[id] ?? 'var(--text-2)',
            flexShrink: 0,
          }}
        />
        {/* Title */}
        <span
          style={{
            fontSize: 11,
            fontWeight: 'bold',
            textTransform: 'uppercase',
            letterSpacing: 0.5,
            color: 'var(--text-1)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {title}
        </span>
        {/* Action buttons placeholder (Task 14) */}
        <div style={{ marginLeft: 'auto' }} />
      </div>

      {/* Body */}
      {!minimized && (
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            minHeight: 0,
          }}
        >
          {Component ? <Component /> : null}
        </div>
      )}
    </div>
  );
}
