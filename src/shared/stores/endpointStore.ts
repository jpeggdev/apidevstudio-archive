import { create } from 'zustand';
import type { Endpoint } from '@/shared/types';
import { endpointCommands } from '@/services/tauri';
import type { NewEndpoint, UpdateEndpointData } from '@/services/tauri/endpoints';

interface EndpointState {
  endpoints: Endpoint[];
  selectedId: string | null;
  loading: boolean;

  load: (projectId: string) => Promise<void>;
  select: (id: string | null) => void;
  create: (data: NewEndpoint) => Promise<Endpoint>;
  update: (id: string, data: UpdateEndpointData) => Promise<void>;
  delete: (id: string) => Promise<void>;
  duplicate: (id: string) => Promise<Endpoint>;
  toggle: (id: string) => Promise<void>;
}

export const useEndpointStore = create<EndpointState>((set, get) => ({
  endpoints: [],
  selectedId: null,
  loading: true,

  load: async (projectId) => {
    const endpoints = await endpointCommands.list(projectId);
    set({ endpoints, loading: false });
  },

  select: (id) => {
    set({ selectedId: id });
  },

  create: async (data) => {
    const endpoint = await endpointCommands.create(data);
    set((s) => ({ endpoints: [...s.endpoints, endpoint] }));
    return endpoint;
  },

  update: async (id, data) => {
    const updated = await endpointCommands.update(id, data);
    set((s) => ({
      endpoints: s.endpoints.map((e) => (e.id === id ? updated : e)),
    }));
  },

  delete: async (id) => {
    await endpointCommands.delete(id);
    set((s) => ({
      endpoints: s.endpoints.filter((e) => e.id !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
    }));
  },

  duplicate: async (id) => {
    const source = get().endpoints.find((e) => e.id === id);
    if (!source) throw new Error(`Endpoint ${id} not found`);
    const endpoint = await endpointCommands.create({
      project_id: source.project_id,
      endpoint_type: source.endpoint_type,
      name: `${source.name} (copy)`,
      path: source.path,
      method: source.method,
      config: source.config,
      operation_id: source.operation_id,
    });
    set((s) => ({ endpoints: [...s.endpoints, endpoint] }));
    return endpoint;
  },

  toggle: async (id) => {
    const endpoint = get().endpoints.find((e) => e.id === id);
    if (!endpoint) return;
    const updated = await endpointCommands.update(id, { enabled: !endpoint.enabled });
    set((s) => ({
      endpoints: s.endpoints.map((e) => (e.id === id ? updated : e)),
    }));
  },
}));
