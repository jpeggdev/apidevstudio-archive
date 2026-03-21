import { create } from 'zustand'
import { endpointCommands } from '@/services/tauri'
import type { Endpoint } from '@/shared/types'
import type { NewEndpoint, UpdateEndpointData } from '@/services/tauri/endpoints'

interface EndpointState {
  endpoints: Endpoint[]
  selectedEndpointId: string | null
  lastDeleted: Endpoint | null
  search: string
  loading: boolean
  loadEndpoints: (projectId: string) => Promise<void>
  createEndpoint: (data: NewEndpoint) => Promise<void>
  updateEndpoint: (id: string, data: UpdateEndpointData) => Promise<void>
  deleteEndpoint: (id: string) => Promise<void>
  restoreEndpoint: (endpoint: Endpoint) => Promise<void>
  toggleEnabled: (id: string) => Promise<void>
  selectEndpoint: (id: string | null) => void
  setSearch: (search: string) => void
}

export const useEndpointStore = create<EndpointState>((set, get) => ({
  endpoints: [],
  selectedEndpointId: null,
  lastDeleted: null,
  search: '',
  loading: false,

  loadEndpoints: async (projectId) => {
    set({ loading: true, selectedEndpointId: null })
    try {
      const endpoints = await endpointCommands.list(projectId)
      set({ endpoints, loading: false })
    } catch (e) {
      console.error('Failed to load endpoints:', e)
      set({ loading: false })
    }
  },

  createEndpoint: async (data) => {
    const endpoint = await endpointCommands.create(data)
    set((s) => ({
      endpoints: [...s.endpoints, endpoint],
      selectedEndpointId: endpoint.id,
    }))
  },

  updateEndpoint: async (id, data) => {
    const endpoint = get().endpoints.find((ep) => ep.id === id)
    if (!endpoint) return
    const updated = await endpointCommands.update(id, data, endpoint.endpoint_type)
    set((s) => ({
      endpoints: s.endpoints.map((ep) => (ep.id === id ? updated : ep)),
    }))
  },

  deleteEndpoint: async (id) => {
    const deleted = get().endpoints.find((ep) => ep.id === id) ?? null
    await endpointCommands.delete(id)
    set((s) => ({
      endpoints: s.endpoints.filter((ep) => ep.id !== id),
      selectedEndpointId: s.selectedEndpointId === id ? null : s.selectedEndpointId,
      lastDeleted: deleted,
    }))
  },

  restoreEndpoint: async (endpoint) => {
    const restored = await endpointCommands.restore(endpoint)
    set((s) => {
      const existingIndex = s.endpoints.findIndex((ep) => ep.id === restored.id)
      const endpoints =
        existingIndex === -1
          ? [...s.endpoints, restored]
          : s.endpoints.map((ep) => (ep.id === restored.id ? restored : ep))
      return {
        endpoints,
        selectedEndpointId: restored.id,
        lastDeleted: null,
      }
    })
  },

  toggleEnabled: async (id) => {
    const endpoint = get().endpoints.find((ep) => ep.id === id)
    if (!endpoint) return
    const updated = await endpointCommands.update(id, { enabled: !endpoint.enabled }, endpoint.endpoint_type)
    set((s) => ({
      endpoints: s.endpoints.map((ep) => (ep.id === id ? updated : ep)),
    }))
  },

  selectEndpoint: (id) => set({ selectedEndpointId: id }),

  setSearch: (search) => set({ search }),
}))
