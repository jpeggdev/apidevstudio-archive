import React, { useCallback } from 'react';
import { useUiStore } from '@/shared/stores';

interface CollapsibleSectionProps {
  id: string;
  label: string;
  count?: number;
  onAdd?: () => void;
  children?: React.ReactNode;
}

export function CollapsibleSection({ id, label, count, onAdd, children }: CollapsibleSectionProps) {
  const collapsed = useUiStore((s) => s.collapsedSections[id] ?? false);
  const toggle = useUiStore((s) => s.toggleSectionCollapse);

  const handleClick = useCallback(() => toggle(id), [toggle, id]);

  return (
    <div>
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '6px 8px',
        }}
      >
        <button
          onClick={handleClick}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            flex: 1,
            border: 'none',
            background: 'none',
            cursor: 'pointer',
            color: 'var(--text-1)',
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            fontFamily: 'inherit',
            padding: 0,
          }}
        >
          <span style={{ fontSize: 10, width: 12, textAlign: 'center', flexShrink: 0 }}>
            {collapsed ? '\u25B8' : '\u25BE'}
          </span>
          <span style={{ flex: 1, textAlign: 'left' }}>{label}</span>
        </button>
        {onAdd && (
          <span
            onClick={onAdd}
            style={{
              fontSize: 14,
              color: 'var(--text-2)',
              cursor: 'pointer',
              lineHeight: 1,
              padding: '0 2px',
            }}
          >
            +
          </span>
        )}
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
      </div>
      {!collapsed && children && (
        <div style={{ padding: '0 8px 4px' }}>{children}</div>
      )}
    </div>
  );
}
