import React from 'react';
import type { ApiRequest } from '@/shared/types';

export function MatchedRulePanel({ request }: { request: ApiRequest }) {
  const endpointType = request.endpoint_id ? 'mock' : 'proxy';

  return (
    <div style={{ padding: 16 }}>
      <div
        style={{
          padding: '12px 16px',
          background: 'var(--bg-2)',
          borderRadius: 6,
          marginBottom: 12,
        }}
      >
        <div style={{ fontSize: 10, color: 'var(--text-2)', marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Endpoint Type
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', textTransform: 'capitalize' }}>
          {endpointType}
        </div>
      </div>

      {request.endpoint_id && (
        <div
          style={{
            padding: '12px 16px',
            background: 'var(--bg-2)',
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 10, color: 'var(--text-2)', marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Matched Endpoint ID
          </div>
          <div style={{ fontSize: 12, fontFamily: 'var(--font-mono, monospace)', color: 'var(--accent)' }}>
            {request.endpoint_id}
          </div>
        </div>
      )}

      <div
        style={{
          padding: '12px 16px',
          background: 'var(--bg-2)',
          borderRadius: 6,
          borderLeft: '3px solid var(--text-2)',
        }}
      >
        <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
          Contract validation results will appear here.
        </div>
      </div>
    </div>
  );
}
