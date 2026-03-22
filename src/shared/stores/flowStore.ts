import { create } from 'zustand'
import { flowCommands } from '@/services/tauri'
import type { Flow, FlowNode, FlowEdge } from '@/shared/types'
import type { NewFlow, UpdateFlowData } from '@/services/tauri/flows'

interface FlowState {
  flows: Flow[]
  activeFlowId: string | null
  selectedNodeId: string | null
  loading: boolean
  load: (projectId: string) => Promise<void>
  create: (data: NewFlow) => Promise<Flow>
  update: (id: string, data: UpdateFlowData) => Promise<void>
  delete: (id: string) => Promise<void>
  setActive: (id: string | null) => void
  setSelectedNode: (id: string | null) => void
  toggleEnabled: (id: string) => Promise<void>
}

export const useFlowStore = create<FlowState>((set, get) => ({
  flows: [],
  activeFlowId: null,
  selectedNodeId: null,
  loading: false,

  load: async (projectId) => {
    set({ loading: true })
    try {
      const flows = await flowCommands.list(projectId)
      set({ flows, loading: false })
    } catch (e) {
      console.error('Failed to load flows:', e)
      set({ loading: false })
    }
  },

  create: async (data) => {
    const flow = await flowCommands.create(data)
    set((s) => ({ flows: [...s.flows, flow] }))
    return flow
  },

  update: async (id, data) => {
    const updated = await flowCommands.update(id, data)
    set((s) => ({
      flows: s.flows.map((f) => (f.id === id ? updated : f)),
    }))
  },

  delete: async (id) => {
    await flowCommands.delete(id)
    set((s) => ({
      flows: s.flows.filter((f) => f.id !== id),
      activeFlowId: s.activeFlowId === id ? null : s.activeFlowId,
    }))
  },

  setActive: (id) => set({ activeFlowId: id, selectedNodeId: null }),

  setSelectedNode: (id) => set({ selectedNodeId: id }),

  toggleEnabled: async (id) => {
    const flow = get().flows.find((f) => f.id === id)
    if (!flow) return
    const updated = flow.enabled
      ? await flowCommands.deactivate(id)
      : await flowCommands.activate(id)
    set((s) => ({
      flows: s.flows.map((f) => (f.id === id ? updated : f)),
    }))
  },
}))
