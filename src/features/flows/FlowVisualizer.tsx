import { useEffect, useCallback, useRef } from 'react';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { FlowToolbar } from './FlowToolbar';
import { useFlowStore, backendToXyflow, xyflowToBackend } from '@/shared/stores/flowStore';
import { flowCommands } from '@/services/tauri/flows';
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
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([] as Node[]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([] as Edge[]);
  const activeFlow = useFlowStore((s) => s.activeFlow);
  const saveDraft = useFlowStore((s) => s.saveDraft);
  const loadDraft = useFlowStore((s) => s.loadDraft);
  const commitDraft = useFlowStore((s) => s.commitDraft);

  const isInitialLoad = useRef(true);

  // Load nodes/edges when active flow changes
  useEffect(() => {
    isInitialLoad.current = true;
    if (activeFlow) {
      const draft = loadDraft(activeFlow.id);
      if (draft) {
        setNodes(JSON.parse(draft.nodes));
        setEdges(JSON.parse(draft.edges));
      } else {
        const { nodes: xyNodes, edges: xyEdges } = backendToXyflow(activeFlow);
        setNodes(xyNodes);
        setEdges(xyEdges);
      }
    } else {
      setNodes([]);
      setEdges([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFlow?.id]);

  // Auto-save draft on node/edge changes (skip initial load)
  useEffect(() => {
    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      return;
    }
    if (activeFlow && nodes.length > 0) {
      saveDraft(activeFlow.id, nodes, edges);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges]);

  const handleSave = useCallback(async () => {
    if (!activeFlow) return;
    const { nodes: backendNodes, edges: backendEdges } = xyflowToBackend(nodes, edges);
    await flowCommands.update(activeFlow.id, { nodes: backendNodes, edges: backendEdges });
    commitDraft(activeFlow.id);
  }, [activeFlow, nodes, edges, saveDraft, commitDraft]);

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
      <FlowToolbar onSave={handleSave} />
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
