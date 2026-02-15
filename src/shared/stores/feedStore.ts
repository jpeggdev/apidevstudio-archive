import { create } from 'zustand';
import { requestCommands } from '@/services/tauri';
import { useInspectorStore } from './inspectorStore';
import type { RequestSummary, RequestFilter, ApiRequest } from '@/shared/types';

const MAX_REQUESTS = 10_000;

function toSummary(req: ApiRequest): RequestSummary {
  return {
    id: req.id,
    method: req.method,
    path: req.path,
    status_code: req.status_code,
    duration: req.duration,
    is_starred: req.is_starred,
    timestamp: req.timestamp,
    endpoint_type: null, // ApiRequest doesn't carry endpoint_type; filled by event payload
  };
}

function matchesFilters(req: RequestSummary, filters: RequestFilter, searchTerm: string): boolean {
  if (filters.method && req.method !== filters.method) return false;
  if (filters.status_code != null && req.status_code !== filters.status_code) return false;
  if (filters.is_starred != null && req.is_starred !== filters.is_starred) return false;
  if (searchTerm) {
    const term = searchTerm.toLowerCase();
    if (!req.path.toLowerCase().includes(term) && !req.method.toLowerCase().includes(term)) {
      return false;
    }
  }
  return true;
}

interface FeedState {
  requests: RequestSummary[];
  selectedId: string | null;
  filters: RequestFilter;
  searchTerm: string;

  filteredRequests: () => RequestSummary[];

  addRequest: (request: RequestSummary) => void;
  setSelected: (id: string | null) => void;
  setFilters: (filters: Partial<RequestFilter>) => void;
  setSearchTerm: (term: string) => void;
  clearRequests: () => void;
  removeRequest: (id: string) => void;
  starRequest: (id: string) => void;
  loadRequests: (projectId: string) => Promise<void>;
}

export const useFeedStore = create<FeedState>((set, get) => ({
  requests: [],
  selectedId: null,
  filters: {},
  searchTerm: '',

  filteredRequests: () => {
    const { requests, filters, searchTerm } = get();
    return requests.filter((r) => matchesFilters(r, filters, searchTerm));
  },

  addRequest: (request) =>
    set((state) => {
      const next = [request, ...state.requests];
      if (next.length > MAX_REQUESTS) next.length = MAX_REQUESTS;
      return { requests: next };
    }),

  setSelected: (id) => {
    set({ selectedId: id });
    if (id) {
      useInspectorStore.getState().selectRequest(id);
    } else {
      useInspectorStore.getState().clear();
    }
  },

  setFilters: (filters) =>
    set((state) => ({ filters: { ...state.filters, ...filters } })),

  setSearchTerm: (term) => set({ searchTerm: term }),

  clearRequests: () => set({ requests: [], selectedId: null }),

  removeRequest: (id) =>
    set((state) => ({
      requests: state.requests.filter((r) => r.id !== id),
      selectedId: state.selectedId === id ? null : state.selectedId,
    })),

  starRequest: (id) =>
    set((state) => ({
      requests: state.requests.map((r) =>
        r.id === id ? { ...r, is_starred: !r.is_starred } : r,
      ),
    })),

  loadRequests: async (projectId) => {
    const { filters } = get();
    const apiRequests = await requestCommands.list(projectId, filters);
    const summaries = apiRequests.map(toSummary);
    set({ requests: summaries });
  },
}));
