import React, { useState } from 'react';
import { useTileResize } from './useTileResize';

interface ResizeHandleProps {
  direction: 'h' | 'v';
  beforeRef: React.RefObject<HTMLElement | null>;
  afterRef: React.RefObject<HTMLElement | null>;
  beforeFlex: number;
  afterFlex: number;
  onResize: (beforeFlex: number, afterFlex: number) => void;
}

export function ResizeHandle({
  direction,
  beforeRef,
  afterRef,
  beforeFlex,
  afterFlex,
  onResize,
}: ResizeHandleProps) {
  const [hovered, setHovered] = useState(false);
  const { onMouseDown, draggingRef } = useTileResize({
    direction,
    beforeRef,
    afterRef,
    beforeFlex,
    afterFlex,
    onResize,
  });

  const isHorizontal = direction === 'h';
  const active = hovered || draggingRef.current;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseDown={onMouseDown}
      style={{
        flex: 'none',
        width: isHorizontal ? 5 : undefined,
        height: isHorizontal ? undefined : 5,
        background: active ? 'var(--accent)' : 'var(--border)',
        cursor: isHorizontal ? 'col-resize' : 'row-resize',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'background 0.15s',
      }}
    >
      {/* Center notch */}
      <div
        style={{
          width: isHorizontal ? 2 : 20,
          height: isHorizontal ? 20 : 2,
          borderRadius: 1,
          background: active ? 'var(--accent)' : 'var(--text-3, rgba(255,255,255,0.15))',
        }}
      />
    </div>
  );
}
