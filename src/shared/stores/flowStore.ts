import { create } from 'zustand';
import type { Node, Edge } from '@xyflow/react';
import type { Flow, FlowRun, FlowNode, FlowEdge, FlowNodeConfig } from '@/shared/types';

/** Convert backend FlowNode[]/FlowEdge[] to xyflow Node[]/Edge[] */
export function backendToXyflow(
  flow: Flow,
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = flow.nodes.map((n, i) => ({
    id: n.id,
    type: n.node_type,
    position: { x: 200, y: i * 150 },
    data: { ...n.config },
  }));

  const edges: Edge[] = flow.edges.map((e) => ({
    id: e.id,
    source: e.from_node,
    sourceHandle: e.from_port,
    target: e.to_node,
    targetHandle: e.to_port,
  }));

  return { nodes, edges };
}

/** Convert xyflow Node[]/Edge[] back to backend FlowNode[]/FlowEdge[] */
export function xyflowToBackend(
  nodes: Node[],
  edges: Edge[],
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const backendNodes: FlowNode[] = nodes.map((n) => ({
    id: n.id,
    node_type: (n.type ?? 'action') as FlowNode['node_type'],
    config: n.data as FlowNodeConfig,
  }));

  const backendEdges: FlowEdge[] = edges.map((e) => ({
    id: e.id,
    from_node: e.source,
    from_port: e.sourceHandle ?? 'default',
    to_node: e.target,
    to_port: e.targetHandle ?? 'default',
  }));

  return { nodes: backendNodes, edges: backendEdges };
}

export interface FlowDraftData {
  nodes: string;
  edges: string;
  viewport: string | null;
  updated_at: string;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function debouncedSave(flowId: string, data: FlowDraftData) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem(`flow-draft-${flowId}`, JSON.stringify(data));
  }, 500);
}

interface FlowState {
  flows: Flow[];
  activeFlowId: string | null;
  activeFlow: Flow | null;
  runs: FlowRun[];
  isPlaying: boolean;
  isRecording: boolean;
  hasDraft: boolean;
  draftUpdatedAt: string | null;

  setFlows: (flows: Flow[]) => void;
  setActiveFlow: (id: string | null) => void;
  addFlow: (flow: Flow) => void;
  updateFlow: (id: string, updates: Partial<Flow>) => void;
  removeFlow: (id: string) => void;
  setRuns: (runs: FlowRun[]) => void;
  setPlaying: (playing: boolean) => void;
  setRecording: (recording: boolean) => void;
  saveDraft: (flowId: string, nodes: unknown[], edges: unknown[], viewport?: unknown) => void;
  loadDraft: (flowId: string) => FlowDraftData | null;
  commitDraft: (flowId: string) => void;
  discardDraft: (flowId: string) => void;
}

export const useFlowStore = create<FlowState>((set, get) => ({
  flows: [],
  activeFlowId: null,
  activeFlow: null,
  runs: [],
  isPlaying: false,
  isRecording: false,
  hasDraft: false,
  draftUpdatedAt: null,

  setFlows: (flows) => set({ flows }),

  setActiveFlow: (id) => {
    const flow = id ? get().flows.find((f) => f.id === id) ?? null : null;
    set({ activeFlowId: id, activeFlow: flow });
  },

  addFlow: (flow) =>
    set((state) => ({ flows: [...state.flows, flow] })),

  updateFlow: (id, updates) =>
    set((state) => {
      const flows = state.flows.map((f) =>
        f.id === id ? { ...f, ...updates } : f,
      );
      const activeFlow =
        state.activeFlowId === id
          ? flows.find((f) => f.id === id) ?? null
          : state.activeFlow;
      return { flows, activeFlow };
    }),

  removeFlow: (id) =>
    set((state) => ({
      flows: state.flows.filter((f) => f.id !== id),
      activeFlowId: state.activeFlowId === id ? null : state.activeFlowId,
      activeFlow: state.activeFlowId === id ? null : state.activeFlow,
    })),

  setRuns: (runs) => set({ runs }),
  setPlaying: (playing) => set({ isPlaying: playing }),
  setRecording: (recording) => set({ isRecording: recording }),

  saveDraft: (flowId, nodes, edges, viewport) => {
    const now = new Date().toISOString();
    const data: FlowDraftData = {
      nodes: JSON.stringify(nodes),
      edges: JSON.stringify(edges),
      viewport: viewport ? JSON.stringify(viewport) : null,
      updated_at: now,
    };
    debouncedSave(flowId, data);
    set({ hasDraft: true, draftUpdatedAt: now });
  },

  loadDraft: (flowId) => {
    try {
      const raw = localStorage.getItem(`flow-draft-${flowId}`);
      if (!raw) return null;
      const data = JSON.parse(raw) as FlowDraftData;
      set({ hasDraft: true, draftUpdatedAt: data.updated_at });
      return data;
    } catch {
      return null;
    }
  },

  commitDraft: (flowId) => {
    localStorage.removeItem(`flow-draft-${flowId}`);
    set({ hasDraft: false, draftUpdatedAt: null });
  },

  discardDraft: (flowId) => {
    localStorage.removeItem(`flow-draft-${flowId}`);
    set({ hasDraft: false, draftUpdatedAt: null });
    // Reload saved state from the existing flow
    const flow = get().flows.find((f) => f.id === flowId);
    if (flow && get().activeFlowId === flowId) {
      set({ activeFlow: { ...flow } });
    }
  },
}));
