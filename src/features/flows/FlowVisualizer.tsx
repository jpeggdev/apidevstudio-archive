import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { FlowToolbar } from './FlowToolbar';
import { useFlowStore } from '@/shared/stores/flowStore';
import { TriggerNode } from './nodes/TriggerNode';
import { ResponseNode } from './nodes/ResponseNode';
import { BranchNode } from './nodes/BranchNode';
import { ActionNode } from './nodes/ActionNode';

const nodeTypes = {
  trigger: TriggerNode,
  response: ResponseNode,
  branch: BranchNode,
  action: ActionNode,
};

export function FlowVisualizer() {
  const [nodes, , onNodesChange] = useNodesState([]);
  const [edges, , onEdgesChange] = useEdgesState([]);
  const activeFlow = useFlowStore((s) => s.activeFlow);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <ReactFlow
        nodeTypes={nodeTypes}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        fitView
        minZoom={0.3}
        maxZoom={2.0}
        style={{ background: 'var(--bg-inset)' }}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--text-3)" />
        <Controls
          showInteractive={false}
          style={{ background: 'var(--bg-raised)', borderColor: 'var(--border)' }}
        />
        <MiniMap
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          maskColor="rgba(0,0,0,0.3)"
        />
      </ReactFlow>
      <FlowToolbar />
      {!activeFlow && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-2)',
            fontSize: 13,
            pointerEvents: 'none',
          }}
        >
          Select a flow from the sidebar to begin
        </div>
      )}
    </div>
  );
}
