import React, { useState } from 'react';

interface ResizeHandleProps {
  direction: 'h' | 'v';
}

export function ResizeHandle({ direction }: ResizeHandleProps) {
  const [hovered, setHovered] = useState(false);

  const isHorizontal = direction === 'h';

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flex: 'none',
        width: isHorizontal ? 5 : undefined,
        height: isHorizontal ? undefined : 5,
        background: hovered ? 'var(--accent)' : 'var(--border)',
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
          background: hovered ? 'var(--accent)' : 'var(--text-3, rgba(255,255,255,0.15))',
        }}
      />
    </div>
  );
}
