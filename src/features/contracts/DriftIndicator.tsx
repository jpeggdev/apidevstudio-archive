import React from 'react';
import type { DriftStatus } from '@/services/tauri/contracts';

interface DriftIndicatorProps {
  driftStatus: DriftStatus;
  onRevalidate: () => void;
}

const dotColors: Record<string, string> = {
  unchanged: 'var(--green)',
  changed: 'var(--yellow)',
  error: 'var(--red)',
};

export function DriftIndicator({ driftStatus, onRevalidate }: DriftIndicatorProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0' }}>
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: dotColors[driftStatus.status] ?? 'var(--text-3)',
          flexShrink: 0,
        }}
      />
      <span style={{ flex: 1, fontSize: 11, color: 'var(--text-1)' }}>
        {driftStatus.status === 'unchanged' && 'Spec in sync'}
        {driftStatus.status === 'changed' && 'Spec has changed'}
        {driftStatus.status === 'error' && driftStatus.message}
      </span>
      {driftStatus.status === 'changed' && (
        <button onClick={onRevalidate} style={revalidateBtnStyle}>
          Re-validate
        </button>
      )}
    </div>
  );
}

const revalidateBtnStyle: React.CSSProperties = {
  padding: '2px 8px',
  fontSize: 10,
  fontWeight: 600,
  border: 'none',
  borderRadius: 3,
  cursor: 'pointer',
  background: 'var(--yellow-soft)',
  color: 'var(--yellow)',
};
