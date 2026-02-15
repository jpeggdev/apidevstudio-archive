import React from 'react';
import { useFlowStore } from '@/shared/stores';
import { useProjectStore } from '@/shared/stores';
import { flowCommands } from '@/services/tauri';
import { LicenseGate } from '@/features/licensing/LicenseGate';

export function FlowsList() {
  const flows = useFlowStore((s) => s.flows);
  const activeFlowId = useFlowStore((s) => s.activeFlowId);
  const setActiveFlow = useFlowStore((s) => s.setActiveFlow);
  const setFlows = useFlowStore((s) => s.setFlows);
  const activeProject = useProjectStore((s) => s.activeProject);

  // Load flows on mount
  React.useEffect(() => {
    if (activeProject) {
      flowCommands.list(activeProject.id).then(setFlows).catch(() => {});
    }
  }, [activeProject, setFlows]);

  return (
    <LicenseGate feature="flows">
      <div style={{ padding: '8px 0' }}>
        {/* Header with + button */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '0 12px 8px', borderBottom: '1px solid var(--border)',
        }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-1)' }}>
            Flows ({flows.length})
          </span>
          <button
            onClick={async () => {
              if (!activeProject) return;
              const flow = await flowCommands.create({
                project_id: activeProject.id,
                name: `Flow ${flows.length + 1}`,
                description: '',
                nodes: [],
                edges: [],
              });
              useFlowStore.getState().addFlow(flow);
              setActiveFlow(flow.id);
            }}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-2)', fontSize: 14, padding: '0 4px',
            }}
          >
            +
          </button>
        </div>

        {/* Flow list */}
        {flows.length === 0 ? (
          <div style={{ padding: '16px 12px', fontSize: 11, color: 'var(--text-2)', textAlign: 'center' }}>
            No flows yet. Click + to create one.
          </div>
        ) : (
          flows.map((flow) => (
            <div
              key={flow.id}
              onClick={() => setActiveFlow(flow.id)}
              style={{
                padding: '6px 12px',
                cursor: 'pointer',
                borderLeft: activeFlowId === flow.id ? '2px solid var(--accent)' : '2px solid transparent',
                background: activeFlowId === flow.id ? 'var(--bg-hover)' : 'transparent',
              }}
              onMouseEnter={(e) => {
                if (activeFlowId !== flow.id) e.currentTarget.style.background = 'var(--bg-hover)';
              }}
              onMouseLeave={(e) => {
                if (activeFlowId !== flow.id) e.currentTarget.style.background = 'transparent';
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-0)', fontWeight: 500 }}>
                {flow.name}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-2)', marginTop: 2 }}>
                {flow.nodes.length} node{flow.nodes.length !== 1 ? 's' : ''}
                {flow.enabled ? '' : ' · disabled'}
              </div>
            </div>
          ))
        )}
      </div>
    </LicenseGate>
  );
}
