import type { Endpoint } from '@/shared/types'
import type { IEndpointPort, NewEndpoint, UpdateEndpointData } from '../ports/IEndpointPort'

let _nextId = 1
function nextId(): string {
  return `inmem-${_nextId++}`
}

/**
 * In-memory adapter for use in tests.
 * Operates on plain TS-shaped Endpoint objects — no codec, no Tauri IPC.
 */
export function createInMemoryEndpointAdapter(
  seed?: Endpoint[],
): IEndpointPort & { _store: Map<string, Endpoint> } {
  const _store = new Map<string, Endpoint>(seed?.map((e) => [e.id, e]) ?? [])

  const adapter: IEndpointPort & { _store: Map<string, Endpoint> } = {
    _store,

    list: async (projectId: string): Promise<Endpoint[]> =>
      Array.from(_store.values()).filter((e) => e.project_id === projectId),

    get: async (id: string): Promise<Endpoint> => {
      const ep = _store.get(id)
      if (!ep) throw new Error(`Endpoint not found: ${id}`)
      return ep
    },

    create: async (data: NewEndpoint): Promise<Endpoint> => {
      const id = nextId()
      const now = new Date().toISOString()
      const ep: Endpoint = {
        id,
        project_id: data.project_id,
        endpoint_type: data.endpoint_type,
        name: data.name,
        path: data.path,
        method: data.method,
        enabled: true,
        config: data.config,
        operation_id: data.operation_id ?? null,
        folder_path: '',
        created_at: now,
        updated_at: now,
      }
      _store.set(id, ep)
      return ep
    },

    update: async (id: string, data: UpdateEndpointData): Promise<Endpoint> => {
      const ep = _store.get(id)
      if (!ep) throw new Error(`Endpoint not found: ${id}`)
      const updated: Endpoint = {
        ...ep,
        ...(data.name !== undefined && { name: data.name }),
        ...(data.path !== undefined && { path: data.path }),
        ...(data.method !== undefined && { method: data.method }),
        ...(data.enabled !== undefined && { enabled: data.enabled }),
        ...(data.config !== undefined && { config: data.config }),
        updated_at: new Date().toISOString(),
      }
      _store.set(id, updated)
      return updated
    },

    delete: async (id: string): Promise<void> => {
      _store.delete(id)
    },

    restore: async (endpoint: Endpoint): Promise<Endpoint> => {
      _store.set(endpoint.id, endpoint)
      return endpoint
    },

    restoreMany: async (_projectId: string, endpoints: Endpoint[]): Promise<Endpoint[]> => {
      for (const ep of endpoints) {
        _store.set(ep.id, ep)
      }
      return endpoints
    },

    findByMethodPath: async (
      projectId: string,
      method: string,
      path: string,
    ): Promise<Endpoint | null> =>
      Array.from(_store.values()).find(
        (e) => e.project_id === projectId && e.method === method && e.path === path,
      ) ?? null,
  }

  return adapter
}
