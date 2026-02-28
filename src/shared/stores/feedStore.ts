import { create } from 'zustand'
import { requestCommands } from '@/services/tauri'
import type { ApiRequest, RequestSummary } from '@/shared/types'

type EndpointTypeFilter = 'mock' | 'proxy' | 'webhook'

interface FeedFilters {
  types: EndpointTypeFilter[]
  errorsOnly: boolean
  search: string
}

interface FeedState {
  requests: RequestSummary[]
  filtered: RequestSummary[]
  selectedId: string | null
  filters: FeedFilters
  loading: boolean
  load: (projectId: string) => Promise<void>
  refresh: (projectId: string) => Promise<void>
  addRequest: (request: RequestSummary) => void
  select: (id: string | null) => void
  setFilters: (filters: Partial<FeedFilters>) => void
  star: (id: string) => Promise<void>
  deleteAll: (projectId: string) => Promise<void>
}

function toSummary(req: ApiRequest): RequestSummary {
  return {
    id: req.id,
    method: req.method,
    path: req.path,
    status_code: req.status_code,
    duration: req.duration,
    is_starred: req.is_starred,
    timestamp: req.timestamp,
    endpoint_type: null,
  }
}

function matchesFilters(req: RequestSummary, filters: FeedFilters): boolean {
  if (filters.types.length > 0 && req.endpoint_type) {
    if (!filters.types.includes(req.endpoint_type as EndpointTypeFilter)) return false
  }

  if (filters.errorsOnly && req.status_code < 400) return false

  if (filters.search) {
    const term = filters.search.toLowerCase()
    const parts = term.split(/\s+/)
    const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head']

    for (const part of parts) {
      if (methods.includes(part)) {
        if (req.method.toLowerCase() !== part) return false
      } else {
        if (!req.path.toLowerCase().includes(part)) return false
      }
    }
  }

  return true
}

function applyFilters(requests: RequestSummary[], filters: FeedFilters): RequestSummary[] {
  return requests.filter((r) => matchesFilters(r, filters))
}

export const useFeedStore = create<FeedState>((set, get) => ({
  requests: [],
  filtered: [],
  selectedId: null,
  filters: { types: [], errorsOnly: false, search: '' },
  loading: false,

  load: async (projectId) => {
    set({ loading: true })
    try {
      const results = await requestCommands.list(projectId, {
        starred_only: false,
        limit: 1000,
      })
      const summaries = results.map(toSummary)
      const { filters } = get()
      set({ requests: summaries, filtered: applyFilters(summaries, filters), loading: false })
    } catch (e) {
      console.error('Failed to load requests:', e)
      set({ loading: false })
    }
  },

  refresh: async (projectId) => {
    try {
      const results = await requestCommands.list(projectId, {
        starred_only: false,
        limit: 1000,
      })
      const summaries = results.map(toSummary)
      const { filters } = get()
      set({ requests: summaries, filtered: applyFilters(summaries, filters) })
    } catch {
      // Silent refresh -- ignore errors
    }
  },

  addRequest: (request) => {
    set((s) => {
      const requests = [request, ...s.requests]
      return { requests, filtered: applyFilters(requests, s.filters) }
    })
  },

  select: (id) => set({ selectedId: id }),

  setFilters: (partial) => {
    set((s) => {
      const filters = { ...s.filters, ...partial }
      return { filters, filtered: applyFilters(s.requests, filters) }
    })
  },

  star: async (id) => {
    const req = get().requests.find((r) => r.id === id)
    if (!req) return
    await requestCommands.star(id, !req.is_starred)
    set((s) => {
      const requests = s.requests.map((r) =>
        r.id === id ? { ...r, is_starred: !r.is_starred } : r
      )
      return { requests, filtered: applyFilters(requests, s.filters) }
    })
  },

  deleteAll: async (projectId) => {
    await requestCommands.deleteAll(projectId)
    set({ requests: [], filtered: [], selectedId: null })
  },
}))
