import { invoke } from '../invoke'
import { decodeEndpoint, encodeConfig, encodeNewEndpoint, encodeUpdateData } from '../codecs/endpointCodec'
import type { WireEndpoint } from '../codecs/endpointCodec'
import type { IEndpointPort, NewEndpoint, UpdateEndpointData } from '../ports/IEndpointPort'
import type { Endpoint, EndpointType, HttpMethod } from '@/shared/types'

export const tauriEndpointAdapter: IEndpointPort = {
  list: async (projectId: string): Promise<Endpoint[]> => {
    const wires = await invoke<WireEndpoint[]>('get_endpoints', { projectId })
    return wires.map(decodeEndpoint)
  },

  get: async (id: string): Promise<Endpoint> => {
    const wire = await invoke<WireEndpoint>('get_endpoint', { id })
    return decodeEndpoint(wire)
  },

  create: async (data: NewEndpoint): Promise<Endpoint> => {
    const wire = await invoke<WireEndpoint>('create_endpoint', { endpoint: encodeNewEndpoint(data) })
    return decodeEndpoint(wire)
  },

  update: async (id: string, data: UpdateEndpointData, endpointType?: EndpointType): Promise<Endpoint> => {
    const wire = await invoke<WireEndpoint>('update_endpoint', { id, data: encodeUpdateData(data, endpointType) })
    return decodeEndpoint(wire)
  },

  delete: (id: string): Promise<void> =>
    invoke<void>('delete_endpoint', { id }),

  restore: async (endpoint: Endpoint): Promise<Endpoint> => {
    const wire = await invoke<WireEndpoint>('restore_endpoint', { endpoint })
    return decodeEndpoint(wire)
  },

  restoreMany: async (projectId: string, endpointsToRestore: Endpoint[]): Promise<Endpoint[]> => {
    const wires = await invoke<WireEndpoint[]>('restore_endpoints', { projectId, endpointsToRestore })
    return wires.map(decodeEndpoint)
  },

  findByMethodPath: async (projectId: string, method: HttpMethod, path: string): Promise<Endpoint | null> => {
    const wire = await invoke<WireEndpoint | null>('find_endpoint_by_method_path', { projectId, method, path })
    return wire ? decodeEndpoint(wire) : null
  },
}
