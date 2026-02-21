import { invoke } from './invoke';
import type {
  Endpoint, EndpointType, HttpMethod,
  MockConfig, ProxyConfig, WebhookConfig, ProxyAuth,
} from '@/shared/types';

/** Data for creating a new endpoint (TS-side shape). */
export interface NewEndpoint {
  project_id: string;
  endpoint_type: EndpointType;
  name: string;
  path: string;
  method: HttpMethod;
  config: Endpoint['config'];
  operation_id?: string | null;
}

/** Partial update data for an endpoint (TS-side shape). */
export interface UpdateEndpointData {
  name?: string;
  path?: string;
  method?: HttpMethod;
  enabled?: boolean;
  config?: Endpoint['config'];
}

// ---------------------------------------------------------------------------
// Wire format transformations
//
// Rust uses serde renames that differ from the ergonomic TS types:
//   Endpoint.type          <-> TS endpoint_type
//   EndpointConfig         <-> tagged enum {type, response/proxy/webhook}
//   ResponseConfig.type    <-> TS response_type
//   ProxyAuth.type         <-> "apikey" vs TS "api_key"
//   variations/callbacks   <-> Option<Vec> (null) vs TS [] (empty array)
// ---------------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */

const AUTH_TYPE_TO_WIRE: Record<string, string> = { api_key: 'apikey' };
const AUTH_TYPE_FROM_WIRE: Record<string, string> = { apikey: 'api_key' };

function configToWire(endpointType: EndpointType, config: Endpoint['config']): unknown {
  switch (endpointType) {
    case 'mock': {
      const c = config as MockConfig;
      return {
        type: 'mock',
        response: {
          type: c.response_type,
          status_code: c.status_code,
          headers: c.headers,
          body: c.body,
          delay: c.delay,
          variations: c.variations.length > 0 ? c.variations : null,
          strict_templates: c.strict_templates,
          callbacks: c.callbacks.length > 0 ? c.callbacks : null,
        },
      };
    }
    case 'proxy': {
      const c = config as ProxyConfig;
      return {
        type: 'proxy',
        proxy: {
          ...c,
          auth: c.auth ? proxyAuthToWire(c.auth) : null,
        },
      };
    }
    case 'webhook':
      return { type: 'webhook', webhook: config };
  }
}

function proxyAuthToWire(auth: ProxyAuth): unknown {
  return {
    type: AUTH_TYPE_TO_WIRE[auth.type] ?? auth.type,
    token: 'token' in auth ? auth.token : null,
    username: 'username' in auth ? auth.username : null,
    password: 'password' in auth ? auth.password : null,
    header_name: 'header_name' in auth ? auth.header_name : null,
  };
}

function configFromWire(wire: any): Endpoint['config'] {
  switch (wire.type) {
    case 'mock': {
      const r = wire.response;
      return {
        response_type: r.type,
        status_code: r.status_code,
        headers: r.headers ?? {},
        body: r.body ?? '',
        delay: r.delay ?? null,
        variations: r.variations ?? [],
        strict_templates: r.strict_templates ?? true,
        callbacks: r.callbacks ?? [],
      } satisfies MockConfig;
    }
    case 'proxy': {
      const p = wire.proxy;
      return {
        ...p,
        auth: p.auth ? proxyAuthFromWire(p.auth) : null,
      } as ProxyConfig;
    }
    case 'webhook':
      return wire.webhook as WebhookConfig;
    default:
      throw new Error(`Unknown endpoint config type: ${wire.type}`);
  }
}

function proxyAuthFromWire(wire: any): ProxyAuth {
  const type = AUTH_TYPE_FROM_WIRE[wire.type] ?? wire.type;
  switch (type) {
    case 'bearer':
      return { type: 'bearer', token: wire.token ?? '' };
    case 'basic':
      return { type: 'basic', username: wire.username ?? '', password: wire.password ?? '' };
    case 'api_key':
      return { type: 'api_key', header_name: wire.header_name ?? 'X-API-Key', token: wire.token ?? '' };
    default:
      return { type: 'bearer', token: wire.token ?? '' };
  }
}

function endpointFromWire(wire: any): Endpoint {
  return {
    id: wire.id,
    project_id: wire.project_id,
    endpoint_type: wire.type,
    name: wire.name,
    path: wire.path,
    method: wire.method,
    enabled: wire.enabled,
    config: configFromWire(wire.config),
    operation_id: wire.operation_id ?? null,
    folder_path: wire.folder_path ?? '',
    created_at: wire.created_at,
    updated_at: wire.updated_at,
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

export const endpointCommands = {
  create: async (data: NewEndpoint): Promise<Endpoint> => {
    const wire = await invoke<unknown>('create_endpoint', {
      endpoint: {
        project_id: data.project_id,
        type: data.endpoint_type,
        name: data.name,
        path: data.path,
        method: data.method,
        config: configToWire(data.endpoint_type, data.config),
        operation_id: data.operation_id ?? null,
      },
    });
    return endpointFromWire(wire);
  },

  get: async (id: string): Promise<Endpoint> => {
    const wire = await invoke<unknown>('get_endpoint', { id });
    return endpointFromWire(wire);
  },

  list: async (projectId: string): Promise<Endpoint[]> => {
    const wires = await invoke<unknown[]>('get_endpoints', { projectId });
    return wires.map(endpointFromWire);
  },

  update: async (id: string, data: UpdateEndpointData, endpointType?: EndpointType): Promise<Endpoint> => {
    const wireData: Record<string, unknown> = {};
    if (data.name !== undefined) wireData.name = data.name;
    if (data.path !== undefined) wireData.path = data.path;
    if (data.method !== undefined) wireData.method = data.method;
    if (data.enabled !== undefined) wireData.enabled = data.enabled;
    if (data.config !== undefined && endpointType) {
      wireData.config = configToWire(endpointType, data.config);
    }
    const wire = await invoke<unknown>('update_endpoint', { id, data: wireData });
    return endpointFromWire(wire);
  },

  delete: (id: string) =>
    invoke<void>('delete_endpoint', { id }),

  restore: async (endpoint: Endpoint): Promise<Endpoint> => {
    const wire = await invoke<unknown>('restore_endpoint', { endpoint });
    return endpointFromWire(wire);
  },

  restoreMany: async (projectId: string, endpointsToRestore: Endpoint[]): Promise<Endpoint[]> => {
    const wires = await invoke<unknown[]>('restore_endpoints', { projectId, endpointsToRestore });
    return wires.map(endpointFromWire);
  },

  findByMethodPath: async (projectId: string, method: HttpMethod, path: string): Promise<Endpoint | null> => {
    const wire = await invoke<unknown | null>('find_endpoint_by_method_path', { projectId, method, path });
    return wire ? endpointFromWire(wire) : null;
  },
};
