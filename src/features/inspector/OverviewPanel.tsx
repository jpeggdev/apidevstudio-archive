import React from 'react';
import type { ApiRequest } from '@/shared/types';
import { useUiStore } from '@/shared/stores/uiStore';
import { useEndpointStore } from '@/shared/stores/endpointStore';

function InfoCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div
      style={{
        padding: '8px 12px',
        background: 'var(--bg-2)',
        borderRadius: 6,
        minWidth: 120,
      }}
    >
      <div style={{ fontSize: 10, color: 'var(--text-2)', marginBottom: 2 }}>{label}</div>
      <div
        style={{
          fontSize: 13,
          fontWeight: 600,
          fontFamily: 'var(--font-mono, monospace)',
          color: color ?? 'var(--text-1)',
        }}
      >
        {value}
      </div>
    </div>
  );
}

function statusColor(code: number): string {
  if (code < 300) return 'var(--green)';
  if (code < 400) return 'var(--yellow)';
  return 'var(--red)';
}

const METHOD_COLORS: Record<string, string> = {
  GET: 'var(--green)',
  POST: 'var(--blue)',
  PUT: 'var(--yellow)',
  PATCH: 'var(--yellow)',
  DELETE: 'var(--red)',
};

export function OverviewPanel({ request }: { request: ApiRequest }) {
  const ts = new Date(request.timestamp);
  const formattedTime = ts.toLocaleString();
  const endpointType = request.endpoint_id ? 'mock' : 'proxy';

  const handleEditEndpoint = () => {
    if (!request.endpoint_id) return;
    useUiStore.getState().setActiveSection('endpoints');
    useEndpointStore.getState().select(request.endpoint_id);
  };

  return (
    <div style={{ padding: 16, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <InfoCard
        label="Method + Path"
        value={`${request.method} ${request.path}`}
        color={METHOD_COLORS[request.method]}
      />
      <InfoCard
        label="Status"
        value={String(request.status_code)}
        color={statusColor(request.status_code)}
      />
      <InfoCard
        label="Duration"
        value={request.duration != null ? `${request.duration}ms` : 'N/A'}
      />
      <InfoCard label="Timestamp" value={formattedTime} />
      <InfoCard label="Endpoint Type" value={endpointType} />
      {request.ip && <InfoCard label="Client IP" value={request.ip} />}
      {request.tags.length > 0 && <InfoCard label="Tags" value={request.tags.join(', ')} />}
      {request.endpoint_id && (
        <div
          role="button"
          tabIndex={0}
          onClick={handleEditEndpoint}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleEditEndpoint(); }}
          style={{
            padding: '8px 12px',
            background: 'var(--bg-2)',
            borderRadius: 6,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--blue)',
          }}
        >
          Edit Endpoint
        </div>
      )}
    </div>
  );
}
