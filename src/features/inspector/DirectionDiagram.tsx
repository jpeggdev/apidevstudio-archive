import React from 'react';
import type { ApiRequest } from '@/shared/types';

const METHOD_COLORS: Record<string, string> = {
  GET: 'var(--green)',
  POST: 'var(--blue)',
  PUT: 'var(--yellow)',
  PATCH: 'var(--yellow)',
  DELETE: 'var(--red)',
  OPTIONS: 'var(--purple)',
  HEAD: 'var(--text-2)',
};

function statusColor(code: number): string {
  if (code < 300) return 'var(--green)';
  if (code < 400) return 'var(--yellow)';
  return 'var(--red)';
}

export function DirectionDiagram({ request }: { request: ApiRequest }) {
  const methodColor = METHOD_COLORS[request.method] ?? 'var(--text-2)';
  const stColor = statusColor(request.status_code);
  const endpointType = request.endpoint_id ? 'mock' : 'proxy';

  return (
    <div
      style={{
        height: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: '0 16px',
        fontSize: 11,
        color: 'var(--text-2)',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
      }}
    >
      {/* Client */}
      <span style={{ fontWeight: 600, color: 'var(--text-1)' }}>Client</span>

      {/* Arrow right */}
      <svg width="24" height="12" viewBox="0 0 24 12">
        <line x1="0" y1="6" x2="18" y2="6" stroke="var(--text-2)" strokeWidth="1.5" />
        <polyline points="15,2 20,6 15,10" fill="none" stroke="var(--text-2)" strokeWidth="1.5" />
      </svg>

      {/* Method + path badge */}
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          background: 'var(--bg-2)',
          borderRadius: 4,
          padding: '2px 8px',
          fontFamily: 'var(--font-mono, monospace)',
          fontSize: 10,
        }}
      >
        <span style={{ color: methodColor, fontWeight: 700 }}>{request.method}</span>
        <span style={{ color: 'var(--text-1)' }}>{request.path}</span>
      </span>

      {/* Arrow right */}
      <svg width="24" height="12" viewBox="0 0 24 12">
        <line x1="0" y1="6" x2="18" y2="6" stroke="var(--text-2)" strokeWidth="1.5" />
        <polyline points="15,2 20,6 15,10" fill="none" stroke="var(--text-2)" strokeWidth="1.5" />
      </svg>

      {/* Server */}
      <span style={{ fontWeight: 600, color: 'var(--text-1)' }}>API Dev Studio</span>

      {/* Arrow right */}
      <svg width="24" height="12" viewBox="0 0 24 12">
        <line x1="0" y1="6" x2="18" y2="6" stroke="var(--text-2)" strokeWidth="1.5" />
        <polyline points="15,2 20,6 15,10" fill="none" stroke="var(--text-2)" strokeWidth="1.5" />
      </svg>

      {/* Endpoint type badge */}
      <span
        style={{
          background: 'var(--bg-2)',
          borderRadius: 4,
          padding: '2px 8px',
          fontSize: 10,
          textTransform: 'capitalize',
          color: 'var(--text-1)',
        }}
      >
        {endpointType}
      </span>

      {/* Arrow right */}
      <svg width="24" height="12" viewBox="0 0 24 12">
        <line x1="0" y1="6" x2="18" y2="6" stroke="var(--text-2)" strokeWidth="1.5" />
        <polyline points="15,2 20,6 15,10" fill="none" stroke="var(--text-2)" strokeWidth="1.5" />
      </svg>

      {/* Status badge */}
      <span
        style={{
          fontWeight: 700,
          fontFamily: 'var(--font-mono, monospace)',
          fontSize: 11,
          color: stColor,
        }}
      >
        {request.status_code}
      </span>
    </div>
  );
}
