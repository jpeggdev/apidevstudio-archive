import React, { useState } from 'react';

interface NodeChromeProps {
  nodeType: 'trigger' | 'response' | 'branch' | 'action';
  method: string;
  path: string;
  selected: boolean;
  children: React.ReactNode;
}

const TYPE_COLORS: Record<string, string> = {
  trigger: 'var(--green)',
  response: 'var(--accent)',
  branch: 'var(--yellow)',
  action: 'var(--teal)',
};

export function NodeChrome({ nodeType, method, path, selected, children }: NodeChromeProps) {
  const [collapsed, setCollapsed] = useState(false);
  const color = TYPE_COLORS[nodeType];

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
      borderRadius: 6,
      minWidth: 140,
      maxWidth: 300,
      width: 180,
      boxShadow: selected ? '0 0 12px rgba(108, 138, 255, 0.3)' : '0 1px 4px rgba(0,0,0,0.2)',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div
        style={{
          height: 28,
          padding: '0 8px',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: color,
          opacity: 0.9,
          cursor: 'grab',
        }}
      >
        <span onClick={() => setCollapsed(!collapsed)} style={{ cursor: 'pointer', fontSize: 10, color: 'var(--bg-base)' }}>
          {collapsed ? '\u25B6' : '\u25BC'}
        </span>
        <span style={{ fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--bg-base)' }}>
          {method}
        </span>
        <span style={{
          fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--bg-base)',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1,
        }}>
          {path}
        </span>
      </div>
      {/* Body */}
      {!collapsed && (
        <div style={{ padding: 8, fontSize: 11, color: 'var(--text-1)' }}>
          {children}
        </div>
      )}
    </div>
  );
}
