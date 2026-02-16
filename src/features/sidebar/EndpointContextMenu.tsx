import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { EndpointType } from '@/shared/types';

interface EndpointContextMenuProps {
  x: number;
  y: number;
  onCreateEndpoint: (type: EndpointType) => void;
  onCreateFlow: () => void;
  onClose: () => void;
}

const items: { label: string; action: 'mock' | 'proxy' | 'webhook' | 'flow' | 'separator' }[] = [
  { label: 'New Mock Endpoint', action: 'mock' },
  { label: 'New Proxy Endpoint', action: 'proxy' },
  { label: 'New Webhook Endpoint', action: 'webhook' },
  { label: '', action: 'separator' },
  { label: 'New Flow', action: 'flow' },
];

export function EndpointContextMenu({ x, y, onCreateEndpoint, onCreateFlow, onClose }: EndpointContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onCloseRef.current();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const handleItemClick = useCallback((action: string) => {
    if (action === 'flow') {
      onCreateFlow();
    } else {
      onCreateEndpoint(action as EndpointType);
    }
    onClose();
  }, [onCreateEndpoint, onCreateFlow, onClose]);

  return (
    <div
      ref={ref}
      style={{
        position: 'fixed',
        left: x,
        top: y,
        background: 'var(--bg-raised)',
        border: '1px solid var(--border)',
        borderRadius: 4,
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
        zIndex: 100,
        padding: '4px 0',
        minWidth: 180,
      }}
    >
      {items.map((item, i) =>
        item.action === 'separator' ? (
          <div
            key={i}
            style={{
              height: 1,
              background: 'var(--border)',
              margin: '4px 0',
            }}
          />
        ) : (
          <div
            key={i}
            onClick={() => handleItemClick(item.action)}
            onMouseEnter={() => setHoveredIndex(i)}
            onMouseLeave={() => setHoveredIndex(null)}
            style={{
              padding: '5px 10px',
              fontSize: 11,
              color: 'var(--text-1)',
              cursor: 'pointer',
              background: hoveredIndex === i ? 'var(--bg-hover)' : 'transparent',
            }}
          >
            {item.label}
          </div>
        ),
      )}
    </div>
  );
}
