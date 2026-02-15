import React from 'react';
import { tileRegistry } from './tileRegistry';
import { useTileActions } from './useTileActions';
import { useTileDrag } from './useTileDrag';
import { DropZone } from './DropZone';

const tileColors: Record<string, string> = {
  feed: 'var(--accent)',
  inspector: 'var(--green, #4ade80)',
  terminal: 'var(--yellow, #facc15)',
};

interface TilePanelProps {
  id: string;
  flex: number;
}

const actionButtonStyle: React.CSSProperties = {
  width: 20,
  height: 20,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: 'none',
  background: 'none',
  color: 'var(--text-2)',
  cursor: 'pointer',
  borderRadius: 3,
  fontSize: 12,
  lineHeight: 1,
  padding: 0,
  flexShrink: 0,
};

export function TilePanel({ id, flex }: TilePanelProps) {
  const entry = tileRegistry[id];
  const title = entry?.title ?? id;
  const Component = entry?.component;
  const minimized = flex === 0;
  const { maximize, minimize, restore, detach, split, isMaximized } = useTileActions(id);

  const handleHeaderClick = minimized ? restore : undefined;
  const { onMouseDown: onDragMouseDown } = useTileDrag(id, minimized);

  return (
    <div
      style={{
        flex: minimized ? 'none' : flex,
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Header */}
      <div
        onClick={handleHeaderClick}
        onMouseDown={onDragMouseDown}
        style={{
          height: 34,
          flexShrink: 0,
          background: 'var(--bg-raised)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 10px',
          gap: 8,
          cursor: minimized ? 'pointer' : 'grab',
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
        {/* Action buttons */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
          <button
            title="Split"
            aria-label="Split"
            onClick={(e) => { e.stopPropagation(); split(); }}
            style={actionButtonStyle}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}
          >
            {'\u229E'}
          </button>
          <button
            title="Detach"
            aria-label="Detach"
            onClick={(e) => { e.stopPropagation(); detach(); }}
            style={actionButtonStyle}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}
          >
            {'\u2197'}
          </button>
          <button
            title="Minimize"
            aria-label="Minimize"
            onClick={(e) => { e.stopPropagation(); minimize(); }}
            style={actionButtonStyle}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}
          >
            {'\u2014'}
          </button>
          <button
            title={isMaximized ? 'Restore' : 'Maximize'}
            aria-label={isMaximized ? 'Restore' : 'Maximize'}
            onClick={(e) => { e.stopPropagation(); maximize(); }}
            style={actionButtonStyle}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}
          >
            {isMaximized ? '\u2299' : '\u25A1'}
          </button>
        </div>
      </div>

      {/* Body */}
      {!minimized && (
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            minHeight: 0,
            position: 'relative',
          }}
        >
          <React.Suspense fallback={
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-2)', fontSize: 12 }}>
              Loading...
            </div>
          }>
            {Component ? <Component /> : null}
          </React.Suspense>
          <DropZone tileId={id} />
        </div>
      )}
    </div>
  );
}
