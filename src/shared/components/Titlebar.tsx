import React from 'react';
import { useProjectStore, useServerStore } from '@/shared/stores';
import { CopyPill } from '@/shared/components/CopyPill';
import { PulseDot } from '@/shared/components/PulseDot';
import { WindowControls } from '@/shared/components/WindowControls';

export function Titlebar() {
  const activeProject = useProjectStore((s) => s.activeProject);
  const { isRunning, port, httpsEnabled, stop } = useServerStore();

  const protocol = httpsEnabled ? 'https' : 'http';
  const url = port ? `${protocol}://localhost:${port}` : '';

  return (
    <div
      data-tauri-drag-region
      style={{
        height: 38,
        width: '100%',
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border)',
        padding: '0 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        boxSizing: 'border-box',
      }}
    >
      {/* Brand */}
      <span
        data-tauri-drag-region
        style={{
          fontSize: 11,
          fontWeight: 'bold',
          letterSpacing: 1,
          color: 'var(--accent)',
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
        }}
      >
        API DEV STUDIO
      </span>

      {/* Separator */}
      <span
        data-tauri-drag-region
        style={{
          width: 1,
          height: 14,
          background: 'var(--border)',
          flexShrink: 0,
        }}
      />

      {/* Project Name */}
      <span data-tauri-drag-region style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
        <span style={{ color: 'var(--text-1)' }}>Project: </span>
        <span style={{ color: 'var(--text-0)', fontWeight: 500 }}>
          {activeProject?.name ?? 'No Project'}
        </span>
      </span>

      {/* URL Pill */}
      {url && <CopyPill text={url} />}

      {/* Environment Tag */}
      <span
        data-tauri-drag-region
        style={{
          fontSize: 10,
          padding: '2px 8px',
          borderRadius: 10,
          background: 'var(--accent-soft)',
          color: 'var(--accent)',
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}
      >
        dev
      </span>

      {/* Right-aligned section */}
      <div
        data-tauri-drag-region
        style={{
          marginLeft: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {/* Server status */}
        <span
          data-tauri-drag-region
          style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}
        >
          <PulseDot color={isRunning ? 'var(--green)' : 'var(--red)'} />
          <span style={{ color: 'var(--text-1)' }}>
            {isRunning ? 'Listening' : 'Stopped'}
          </span>
        </span>

        {/* Stop Server button */}
        {isRunning && activeProject && (
          <button
            onClick={() => stop(activeProject.id)}
            style={{
              fontSize: 11,
              padding: '4px 10px',
              borderRadius: 6,
              border: '1px solid var(--red)',
              color: 'var(--red)',
              background: 'transparent',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            Stop Server
          </button>
        )}
      </div>

      {/* Window Controls */}
      <WindowControls />
    </div>
  );
}
