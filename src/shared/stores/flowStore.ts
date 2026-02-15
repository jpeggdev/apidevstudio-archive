import { create } from 'zustand';
import type { Flow, FlowRun } from '@/shared/types';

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
}));
