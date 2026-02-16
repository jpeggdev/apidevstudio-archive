import React, { useEffect, useState, useCallback } from 'react';
import { useTunnelStore } from '@/shared/stores';
import { CopyPill } from '@/shared/components/CopyPill';
import type { TunnelProvider } from '@/services/tauri/tunnel';

const PROVIDERS: { key: TunnelProvider; label: string }[] = [
  { key: 'cloudflared', label: 'Cloudflared' },
  { key: 'ngrok', label: 'ngrok' },
  { key: 'localtunnel', label: 'localtunnel' },
];

interface TunnelPanelProps {
  projectId?: string;
  port?: number;
}

export function TunnelPanel({ projectId = '', port = 3000 }: TunnelPanelProps) {
  const { info, detected, loading, starting, detect, start, stop } = useTunnelStore();
  const [selectedProvider, setSelectedProvider] = useState<TunnelProvider>('cloudflared');

  useEffect(() => {
    detect();
  }, [detect]);

  const isActive = info !== null;

  const handleToggle = useCallback(async () => {
    if (isActive) {
      await stop(projectId);
    } else {
      await start(projectId, port, selectedProvider);
    }
  }, [isActive, stop, start, projectId, port, selectedProvider]);

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-0)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        Tunnel
      </div>

      {/* Provider detection */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Providers</span>
        {loading ? (
          <span style={{ fontSize: 11, color: 'var(--text-2)' }}>Detecting...</span>
        ) : (
          PROVIDERS.map(({ key, label }) => {
            const available = detected?.[key] ?? false;
            return (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-1)' }}>
                <span style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: available ? 'var(--green)' : 'var(--red)',
                }} />
                {label}
              </div>
            );
          })
        )}
      </div>

      {/* Provider selector */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Provider</span>
        <select
          value={selectedProvider}
          onChange={(e) => setSelectedProvider(e.target.value as TunnelProvider)}
          disabled={isActive}
          style={selectStyle}
        >
          {PROVIDERS.map(({ key, label }) => (
            <option key={key} value={key} disabled={!(detected?.[key] ?? false)}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Start/Stop */}
      <button
        onClick={handleToggle}
        disabled={starting || loading}
        style={{
          padding: '5px 10px',
          fontSize: 11,
          fontWeight: 600,
          background: isActive ? 'var(--red-soft)' : 'var(--green-soft)',
          color: isActive ? 'var(--red)' : 'var(--green)',
          border: 'none',
          borderRadius: 3,
          cursor: starting ? 'wait' : 'pointer',
          opacity: starting ? 0.6 : 1,
        }}
      >
        {starting ? 'Starting...' : isActive ? 'Stop Tunnel' : 'Start Tunnel'}
      </button>

      {/* Active tunnel info */}
      {info && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, background: 'var(--bg-inset)', borderRadius: 4 }}>
          <div style={{ fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Public URL</div>
          <CopyPill text={info.public_url} />
          <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--text-1)' }}>
            <span>Port: <span style={{ color: 'var(--text-0)', fontFamily: 'var(--font-mono)' }}>{info.port}</span></span>
            <span>Started: <span style={{ color: 'var(--text-0)' }}>{new Date(info.started_at).toLocaleTimeString()}</span></span>
          </div>
        </div>
      )}
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  padding: '4px 6px',
  fontSize: 11,
  fontFamily: 'var(--font-mono)',
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
};
