import React, { useCallback } from 'react';
import { useUiStore } from '@/shared/stores';

interface CollapsibleSectionProps {
  id: string;
  label: string;
  count?: number;
  children?: React.ReactNode;
}

export function CollapsibleSection({ id, label, count, children }: CollapsibleSectionProps) {
  const collapsed = useUiStore((s) => s.collapsedSections[id] ?? false);
  const toggle = useUiStore((s) => s.toggleSectionCollapse);

  const handleClick = useCallback(() => toggle(id), [toggle, id]);

  return (
    <div>
      <button
        onClick={handleClick}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '6px 8px',
          border: 'none',
          background: 'none',
          cursor: 'pointer',
          color: 'var(--text-1)',
          fontSize: 11,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          fontFamily: 'inherit',
        }}
      >
        <span style={{ fontSize: 10, width: 12, textAlign: 'center', flexShrink: 0 }}>
          {collapsed ? '\u25B8' : '\u25BE'}
        </span>
        <span style={{ flex: 1, textAlign: 'left' }}>{label}</span>
        {count !== undefined && (
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              background: 'var(--bg-hover)',
              color: 'var(--text-2)',
              borderRadius: 8,
              padding: '0 6px',
              lineHeight: '16px',
              minWidth: 16,
              textAlign: 'center',
            }}
          >
            {count}
          </span>
        )}
      </button>
      {!collapsed && children && (
        <div style={{ padding: '0 8px 4px' }}>{children}</div>
      )}
    </div>
  );
}
