import React, { useCallback } from 'react';
import type { Endpoint, ProxyConfig, ProxyMode } from '@/shared/types';
import { MethodBadge } from '@/shared/components/MethodBadge';
import { useEndpointStore } from '@/shared/stores';

const proxyModeStyles: Record<ProxyMode, { color: string; label: string }> = {
  live: { color: 'var(--green)', label: 'live' },
  mock: { color: 'var(--purple)', label: 'replay' },
};

interface EndpointItemProps {
  endpoint: Endpoint;
  captureCount?: number;
}

export const EndpointItem = React.memo(function EndpointItem({ endpoint, captureCount }: EndpointItemProps) {
  const selectedId = useEndpointStore((s) => s.selectedId);
  const select = useEndpointStore((s) => s.select);
  const isSelected = selectedId === endpoint.id;

  const handleClick = useCallback(() => {
    select(endpoint.id);
  }, [select, endpoint.id]);

  const isProxy = endpoint.endpoint_type === 'proxy';
  const isWebhook = endpoint.endpoint_type === 'webhook';
  const proxyMode = isProxy ? (endpoint.config as ProxyConfig).mode : null;
  const isRecording = isProxy && (endpoint.config as ProxyConfig).record_responses;

  return (
    <button
      onClick={handleClick}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 4px',
        border: 'none',
        background: isSelected ? 'var(--bg-hover)' : 'none',
        cursor: 'pointer',
        borderRadius: 4,
        opacity: endpoint.enabled ? 1 : 0.5,
        fontFamily: 'inherit',
        textAlign: 'left',
      }}
    >
      <MethodBadge method={endpoint.method} />
      <span
        style={{
          flex: 1,
          fontSize: 12,
          color: 'var(--text-1)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {endpoint.path}
      </span>
      {isProxy && proxyMode && (
        <span
          style={{
            fontSize: 9,
            fontWeight: 700,
            color: isRecording ? 'var(--red)' : proxyModeStyles[proxyMode].color,
            textTransform: 'uppercase',
            flexShrink: 0,
          }}
        >
          {isRecording ? 'rec' : proxyModeStyles[proxyMode].label}
        </span>
      )}
      {isWebhook && captureCount !== undefined && captureCount > 0 && (
        <span
          style={{
            fontSize: 9,
            fontWeight: 700,
            background: 'var(--teal-soft)',
            color: 'var(--teal)',
            borderRadius: 8,
            padding: '0 5px',
            lineHeight: '16px',
            minWidth: 16,
            textAlign: 'center',
            flexShrink: 0,
          }}
        >
          {captureCount}
        </span>
      )}
    </button>
  );
});
