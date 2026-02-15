import { invoke } from './invoke';
import type { Endpoint, HttpMethod } from '@/shared/types';

/** Data for creating a new endpoint (mirrors Rust NewEndpoint). */
export interface NewEndpoint {
  project_id: string;
  endpoint_type: Endpoint['endpoint_type'];
  name: string;
  path: string;
  method: HttpMethod;
  config: Endpoint['config'];
  operation_id?: string | null;
}

/** Partial update data for an endpoint (mirrors Rust UpdateEndpointData). */
export interface UpdateEndpointData {
  name?: string;
  path?: string;
  method?: HttpMethod;
  enabled?: boolean;
  config?: Endpoint['config'];
  endpoint_type?: Endpoint['endpoint_type'];
  operation_id?: string | null;
  folder_path?: string;
}

export const endpointCommands = {
  create: (endpoint: NewEndpoint) =>
    invoke<Endpoint>('create_endpoint', { endpoint }),

  get: (id: string) =>
    invoke<Endpoint>('get_endpoint', { id }),

  list: (projectId: string) =>
    invoke<Endpoint[]>('get_endpoints', { projectId }),

  update: (id: string, data: UpdateEndpointData) =>
    invoke<Endpoint>('update_endpoint', { id, data }),

  delete: (id: string) =>
    invoke<void>('delete_endpoint', { id }),

  restore: (endpoint: Endpoint) =>
    invoke<Endpoint>('restore_endpoint', { endpoint }),

  restoreMany: (projectId: string, endpointsToRestore: Endpoint[]) =>
    invoke<Endpoint[]>('restore_endpoints', { projectId, endpointsToRestore }),

  findByMethodPath: (projectId: string, method: HttpMethod, path: string) =>
    invoke<Endpoint | null>('find_endpoint_by_method_path', { projectId, method, path }),
};
