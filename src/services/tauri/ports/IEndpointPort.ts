import type { Endpoint, EndpointType, HttpMethod } from '@/shared/types'

/** Data required to create a new endpoint. */
export interface NewEndpoint {
  project_id: string
  endpoint_type: EndpointType
  name: string
  path: string
  method: HttpMethod
  config: Endpoint['config']
  operation_id?: string | null
}

/** Partial fields that may be updated on an existing endpoint. */
export interface UpdateEndpointData {
  name?: string
  path?: string
  method?: HttpMethod
  enabled?: boolean
  config?: Endpoint['config']
}

/**
 * Port interface that stores depend on.
 * Production code is backed by TauriEndpointAdapter; tests use InMemoryEndpointAdapter.
 */
export interface IEndpointPort {
  list(projectId: string): Promise<Endpoint[]>
  get(id: string): Promise<Endpoint>
  create(data: NewEndpoint): Promise<Endpoint>
  update(id: string, data: UpdateEndpointData, endpointType?: EndpointType): Promise<Endpoint>
  delete(id: string): Promise<void>
  restore(endpoint: Endpoint): Promise<Endpoint>
  restoreMany(projectId: string, endpoints: Endpoint[]): Promise<Endpoint[]>
  findByMethodPath(projectId: string, method: HttpMethod, path: string): Promise<Endpoint | null>
}
