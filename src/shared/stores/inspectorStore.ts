import { create } from 'zustand'
import { requestCommands } from '@/services/tauri'
import type { ApiRequest } from '@/shared/types'

type InspectorTab = 'overview' | 'request' | 'response' | 'rule'

interface InspectorState {
  selectedRequest: ApiRequest | null
  activeTab: InspectorTab
  loading: boolean
  selectRequest: (id: string) => Promise<void>
  setActiveTab: (tab: InspectorTab) => void
  clear: () => void
}

export const useInspectorStore = create<InspectorState>((set) => ({
  selectedRequest: null,
  activeTab: 'overview',
  loading: false,

  selectRequest: async (id) => {
    set({ loading: true })
    try {
      const request = await requestCommands.get(id)
      set({ selectedRequest: request, loading: false })
    } catch (e) {
      console.error('Failed to load request:', e)
      set({ loading: false })
    }
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  clear: () => set({ selectedRequest: null, activeTab: 'overview' }),
}))
