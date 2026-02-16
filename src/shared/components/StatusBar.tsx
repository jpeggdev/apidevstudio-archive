import React from 'react';
import { PulseDot } from '@/shared/components/PulseDot';
import { StatusItem } from '@/shared/components/StatusItem';
import { useServerStore, useLicenseStore, useUiStore } from '@/shared/stores';

export function StatusBar() {
  const isRunning = useServerStore((s) => s.isRunning);
  const port = useServerStore((s) => s.port);
  const httpsEnabled = useServerStore((s) => s.httpsEnabled);
  const tier = useLicenseStore((s) => s.tier);

  return (
    <div
      style={{
        height: 26,
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        background: 'var(--bg-surface)',
        borderTop: '1px solid var(--border)',
      }}
    >
      <StatusItem>
        <span style={{ marginRight: 6, display: 'inline-flex' }}>
          <PulseDot color={isRunning ? 'var(--green)' : 'var(--red)'} />
        </span>
        <span style={{ color: isRunning ? 'var(--green)' : 'var(--red)' }}>
          {isRunning ? 'Running' : 'Stopped'}
        </span>
      </StatusItem>

      <StatusItem>Port {port ?? '—'}</StatusItem>

      <StatusItem>0 endpoints</StatusItem>

      <StatusItem>0 requests</StatusItem>

      <StatusItem>HTTPS: {httpsEnabled ? 'on' : 'off'}</StatusItem>

      <StatusItem>Tunnel: off</StatusItem>

      <div
        style={{
          marginLeft: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '0 8px',
          fontSize: 11,
          color: 'var(--text-2)',
        }}
      >
        <button
          onClick={() => useUiStore.getState().resetLayout()}
          style={{
            border: 'none',
            background: 'none',
            color: 'var(--text-2)',
            cursor: 'pointer',
            fontSize: 11,
            padding: '0 4px',
          }}
          title="Reset tile layout to default"
        >
          Reset Layout
        </button>
        <span>{tier === 'pro' ? 'Pro License' : 'Free'}</span>
      </div>
    </div>
  );
}
