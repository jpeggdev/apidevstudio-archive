import React, { useEffect, useState, useCallback } from 'react';
import { useEnvironmentStore } from '@/shared/stores';
import { EnvironmentEditor } from './EnvironmentEditor';

interface EnvironmentManagerProps {
  projectId?: string | null;
}

export function EnvironmentManager({ projectId }: EnvironmentManagerProps) {
  const { environments, activeId, loading, load, create, setActive } = useEnvironmentStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    load(projectId);
  }, [load, projectId]);

  const handleCreate = useCallback(async () => {
    await create('New Environment', projectId);
  }, [create, projectId]);

  const handleActivate = useCallback(
    (envId: string) => {
      if (!projectId) return;
      setActive(projectId, activeId === envId ? null : envId);
    },
    [setActive, projectId, activeId],
  );

  const toggleExpand = useCallback((id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  }, []);

  if (loading) {
    return (
      <div style={{ padding: 12, fontSize: 11, color: 'var(--text-2)' }}>
        Loading environments...
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '6px 8px',
        }}
      >
        <span
          style={{
            flex: 1,
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            color: 'var(--text-1)',
          }}
        >
          Environments
        </span>
        <button onClick={handleCreate} style={addBtnStyle} title="New environment">
          +
        </button>
      </div>

      {/* List */}
      {environments.length === 0 && (
        <div style={{ padding: '8px 12px', fontSize: 11, color: 'var(--text-3)' }}>
          No environments yet
        </div>
      )}

      {environments.map((env) => {
        const isActive = env.id === activeId;
        const isExpanded = env.id === expandedId;

        return (
          <div
            key={env.id}
            style={{
              borderLeft: isActive ? '2px solid var(--accent)' : '2px solid transparent',
              background: isExpanded ? 'var(--bg-surface)' : 'transparent',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 8px',
                cursor: 'pointer',
              }}
              onClick={() => toggleExpand(env.id)}
            >
              {/* Active radio */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleActivate(env.id);
                }}
                title={isActive ? 'Deactivate' : 'Set as active'}
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  border: isActive ? '2px solid var(--accent)' : '2px solid var(--text-3)',
                  background: isActive ? 'var(--accent)' : 'transparent',
                  cursor: 'pointer',
                  flexShrink: 0,
                  padding: 0,
                }}
              />

              {/* Name + count */}
              <span style={{ flex: 1, fontSize: 12, color: 'var(--text-0)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {env.name}
              </span>

              {/* Scope badge */}
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 600,
                  color: env.project_id ? 'var(--accent)' : 'var(--text-2)',
                  textTransform: 'uppercase',
                  flexShrink: 0,
                }}
              >
                {env.project_id ? 'Project' : 'Global'}
              </span>

              {/* Variable count */}
              <span
                style={{
                  fontSize: 10,
                  color: 'var(--text-2)',
                  background: 'var(--bg-hover)',
                  borderRadius: 8,
                  padding: '0 5px',
                  lineHeight: '16px',
                  flexShrink: 0,
                }}
              >
                {env.variables.length}
              </span>
            </div>

            {isExpanded && (
              <div style={{ padding: '0 10px 8px' }}>
                <EnvironmentEditor environment={env} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const addBtnStyle: React.CSSProperties = {
  width: 22,
  height: 22,
  padding: 0,
  border: 'none',
  background: 'var(--bg-hover)',
  color: 'var(--text-1)',
  cursor: 'pointer',
  fontSize: 14,
  lineHeight: '22px',
  textAlign: 'center',
  borderRadius: 4,
};
