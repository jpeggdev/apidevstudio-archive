import React, { useState, useCallback } from 'react';
import { useProjectStore, useServerStore } from '@/shared/stores';
import { CopyPill } from '@/shared/components/CopyPill';
import { PulseDot } from '@/shared/components/PulseDot';
import { WindowControls } from '@/shared/components/WindowControls';

export function Titlebar() {
  const activeProject = useProjectStore((s) => s.activeProject);
  const projects = useProjectStore((s) => s.projects);
  const createProject = useProjectStore((s) => s.create);
  const setActiveProject = useProjectStore((s) => s.setActive);
  const { isRunning, port, httpsEnabled, starting, start, stop } = useServerStore();
  const [showMenu, setShowMenu] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  const handleCreate = useCallback(async () => {
    const name = newName.trim() || 'New Project';
    try {
      const project = await createProject(name, 3000);
      await setActiveProject(project.id);
    } catch {
      // Backend not available — ignore
    }
    setNewName('');
    setCreating(false);
    setShowMenu(false);
  }, [newName, createProject, setActiveProject]);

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

      {/* Project Selector */}
      <div style={{ position: 'relative', fontSize: 12, whiteSpace: 'nowrap' }}>
        <span
          onClick={() => setShowMenu((v) => !v)}
          style={{ cursor: 'pointer', userSelect: 'none' }}
        >
          <span style={{ color: 'var(--text-1)' }}>Project: </span>
          <span style={{ color: 'var(--text-0)', fontWeight: 500 }}>
            {activeProject?.name ?? 'No Project'}
          </span>
          <span style={{ color: 'var(--text-2)', marginLeft: 4, fontSize: 10 }}>{'\u25BC'}</span>
        </span>

        {showMenu && (
          <div
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              marginTop: 4,
              minWidth: 180,
              background: 'var(--bg-raised)',
              border: '1px solid var(--border)',
              borderRadius: 4,
              padding: '4px 0',
              zIndex: 100,
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            }}
          >
            {projects.map((p) => (
              <div
                key={p.id}
                onClick={() => { setActiveProject(p.id).catch(() => {}); setShowMenu(false); }}
                style={{
                  padding: '5px 10px',
                  fontSize: 11,
                  cursor: 'pointer',
                  color: p.id === activeProject?.id ? 'var(--accent)' : 'var(--text-0)',
                  background: 'transparent',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                {p.name}
              </div>
            ))}

            {!creating ? (
              <div
                onClick={() => setCreating(true)}
                style={{
                  padding: '5px 10px',
                  fontSize: 11,
                  cursor: 'pointer',
                  color: 'var(--accent)',
                  borderTop: projects.length > 0 ? '1px solid var(--border)' : 'none',
                  marginTop: projects.length > 0 ? 2 : 0,
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                + New Project
              </div>
            ) : (
              <div style={{ padding: '6px 10px', borderTop: '1px solid var(--border)', marginTop: 2 }}>
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') { setCreating(false); setShowMenu(false); } }}
                  placeholder="Project name"
                  style={{
                    width: '100%',
                    fontSize: 11,
                    padding: '3px 6px',
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border)',
                    borderRadius: 3,
                    color: 'var(--text-0)',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>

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

        {/* Start / Stop Server button */}
        {activeProject && (
          isRunning ? (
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
          ) : (
            <button
              onClick={() => start(activeProject.id)}
              disabled={starting}
              style={{
                fontSize: 11,
                padding: '4px 10px',
                borderRadius: 6,
                border: '1px solid var(--green)',
                color: 'var(--green)',
                background: 'transparent',
                cursor: starting ? 'default' : 'pointer',
                opacity: starting ? 0.6 : 1,
                whiteSpace: 'nowrap',
              }}
            >
              {starting ? 'Starting...' : 'Start Server'}
            </button>
          )
        )}
      </div>

      {/* Window Controls */}
      <WindowControls />
    </div>
  );
}
