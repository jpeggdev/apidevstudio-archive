import { create } from 'zustand';
import type { ApiRequest } from '@/shared/types';
import { requestCommands } from '@/services/tauri';

export type InspectorTab = 'overview' | 'request' | 'response' | 'matched-rule';

interface InspectorState {
  selectedRequest: ApiRequest | null;
  activeTab: InspectorTab;
  loading: boolean;

  selectRequest: (id: string) => Promise<void>;
  setTab: (tab: InspectorTab) => void;
  clear: () => void;
}

export const useInspectorStore = create<InspectorState>((set) => ({
  selectedRequest: null,
  activeTab: 'overview',
  loading: false,

  selectRequest: async (id) => {
    set({ loading: true });
    try {
      const request = await requestCommands.get(id);
      set({ selectedRequest: request, activeTab: 'overview', loading: false });
    } catch {
      set({ loading: false });
    }
  },

  setTab: (tab) => set({ activeTab: tab }),

  clear: () => set({ selectedRequest: null, activeTab: 'overview', loading: false }),
}));
