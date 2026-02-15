import React from 'react';
import type { ApiRequest } from '@/shared/types';

interface CaptureListProps {
  captures: ApiRequest[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const METHOD_COLORS: Record<string, string> = {
  GET: 'var(--green)',
  POST: 'var(--blue)',
  PUT: 'var(--yellow)',
  PATCH: 'var(--yellow)',
  DELETE: 'var(--red)',
};

function statusColor(code: number): string {
  if (code < 300) return 'var(--green)';
  if (code < 400) return 'var(--yellow)';
  return 'var(--red)';
}

export function CaptureList({ captures, selectedId, onSelect }: CaptureListProps) {
  if (captures.length === 0) {
    return (
      <div style={{ padding: '16px 0', fontSize: 12, color: 'var(--text-2)', textAlign: 'center' }}>
        No captured requests yet.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {captures.map((req) => {
        const selected = req.id === selectedId;
        return (
          <button
            key={req.id}
            onClick={() => onSelect(req.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 8px',
              background: selected ? 'var(--accent-soft, rgba(99,102,241,0.1))' : 'transparent',
              border: '1px solid',
              borderColor: selected ? 'var(--accent)' : 'transparent',
              borderRadius: 4,
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
            }}
          >
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                fontFamily: 'var(--font-mono, monospace)',
                color: METHOD_COLORS[req.method] ?? 'var(--text-1)',
                minWidth: 40,
              }}
            >
              {req.method}
            </span>
            <span
              style={{
                flex: 1,
                fontSize: 12,
                fontFamily: 'var(--font-mono, monospace)',
                color: 'var(--text-0)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {req.path}
            </span>
            <span style={{ fontSize: 11, fontWeight: 600, color: statusColor(req.status_code) }}>
              {req.status_code}
            </span>
            <span style={{ fontSize: 10, color: 'var(--text-2)', flexShrink: 0 }}>
              {new Date(req.timestamp).toLocaleTimeString()}
            </span>
          </button>
        );
      })}
    </div>
  );
}
