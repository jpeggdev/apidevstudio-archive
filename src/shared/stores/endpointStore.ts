import { create } from 'zustand'
import { tauriEndpointAdapter } from '@/services/tauri/adapters/TauriEndpointAdapter'
import type { IEndpointPort, NewEndpoint, UpdateEndpointData } from '@/services/tauri/ports/IEndpointPort'
import type { Endpoint } from '@/shared/types'

let _adapter: IEndpointPort = tauriEndpointAdapter

/** Swap the adapter — use in tests with createInMemoryEndpointAdapter(). */
export function setEndpointAdapter(adapter: IEndpointPort): void {
  _adapter = adapter
}

interface EndpointState {
  endpoints: Endpoint[]
  selectedEndpointId: string | null
  search: string
  loading: boolean
  loadEndpoints: (projectId: string) => Promise<void>
  createEndpoint: (data: NewEndpoint) => Promise<void>
  updateEndpoint: (id: string, data: UpdateEndpointData) => Promise<void>
  deleteEndpoint: (id: string) => Promise<void>
  toggleEnabled: (id: string) => Promise<void>
  selectEndpoint: (id: string | null) => void
  setSearch: (search: string) => void
}

export const useEndpointStore = create<EndpointState>((set, get) => ({
  endpoints: [],
  selectedEndpointId: null,
  search: '',
  loading: false,

  loadEndpoints: async (projectId) => {
    set({ loading: true, selectedEndpointId: null })
    try {
      const endpoints = await _adapter.list(projectId)
      set({ endpoints, loading: false })
    } catch (e) {
      console.error('Failed to load endpoints:', e)
      set({ loading: false })
    }
  },

  createEndpoint: async (data) => {
    const endpoint = await _adapter.create(data)
    set((s) => ({
      endpoints: [...s.endpoints, endpoint],
      selectedEndpointId: endpoint.id,
    }))
  },

  updateEndpoint: async (id, data) => {
    const endpoint = get().endpoints.find((ep) => ep.id === id)
    if (!endpoint) return
    const updated = await _adapter.update(id, data, endpoint.endpoint_type)
    set((s) => ({
      endpoints: s.endpoints.map((ep) => (ep.id === id ? updated : ep)),
    }))
  },

  deleteEndpoint: async (id) => {
    await _adapter.delete(id)
    set((s) => ({
      endpoints: s.endpoints.filter((ep) => ep.id !== id),
      selectedEndpointId: s.selectedEndpointId === id ? null : s.selectedEndpointId,
    }))
  },

  toggleEnabled: async (id) => {
    const endpoint = get().endpoints.find((ep) => ep.id === id)
    if (!endpoint) return
    const updated = await _adapter.update(id, { enabled: !endpoint.enabled }, endpoint.endpoint_type)
    set((s) => ({
      endpoints: s.endpoints.map((ep) => (ep.id === id ? updated : ep)),
    }))
  },

  selectEndpoint: (id) => set({ selectedEndpointId: id }),

  setSearch: (search) => set({ search }),
}))
