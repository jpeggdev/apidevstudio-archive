import React, { useState, useCallback } from 'react';
import { useDragStore, executeDrop } from './useTileDrag';

type DropRegion = 'top' | 'bottom' | 'left' | 'right' | 'center';

interface DropZoneProps {
  tileId: string;
}

const regionStyles: Record<DropRegion, React.CSSProperties> = {
  top: { top: 0, left: 0, right: 0, height: '25%' },
  bottom: { bottom: 0, left: 0, right: 0, height: '25%' },
  left: { top: '25%', left: 0, bottom: '25%', width: '25%' },
  right: { top: '25%', right: 0, bottom: '25%', width: '25%' },
  center: { top: '25%', left: '25%', right: '25%', bottom: '25%' },
};

const highlightColor = 'rgba(99, 102, 241, 0.25)';
const highlightBorder = 'rgba(99, 102, 241, 0.6)';

export function DropZone({ tileId }: DropZoneProps) {
  const draggingId = useDragStore((s) => s.draggingId);
  const [hovered, setHovered] = useState<DropRegion | null>(null);

  const handleMouseUp = useCallback(
    (region: DropRegion) => {
      if (!draggingId || draggingId === tileId) return;
      executeDrop(draggingId, tileId, region);
    },
    [draggingId, tileId],
  );

  // Only show when something is being dragged and it's not this tile
  if (!draggingId || draggingId === tileId) return null;

  const regions: DropRegion[] = ['top', 'bottom', 'left', 'right', 'center'];

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 1000,
      }}
    >
      {regions.map((region) => (
        <div
          key={region}
          onMouseEnter={() => setHovered(region)}
          onMouseLeave={() => setHovered(null)}
          onMouseUp={() => handleMouseUp(region)}
          style={{
            position: 'absolute',
            ...regionStyles[region],
            background: hovered === region ? highlightColor : 'transparent',
            border: hovered === region ? `2px dashed ${highlightBorder}` : '2px dashed transparent',
            borderRadius: 4,
            transition: 'background 0.1s, border-color 0.1s',
            boxSizing: 'border-box',
          }}
        />
      ))}
    </div>
  );
}
