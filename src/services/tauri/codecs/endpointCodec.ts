import type {
  Endpoint, EndpointType, HttpMethod, ResponseType,
  MockConfig, ProxyConfig, WebhookConfig, ProxyAuth,
  ResponseVariation, Callback, ProxyMode, MockSelection,
} from '@/shared/types'
import type { NewEndpoint, UpdateEndpointData } from '../ports/IEndpointPort'

// ---------------------------------------------------------------------------
// Wire types — explicit shapes matching Rust serde output
// ---------------------------------------------------------------------------

export interface WireEndpoint {
  id: string
  project_id: string
  /** Rust serde rename: TS `endpoint_type` is `type` on the wire */
  type: string
  name: string
  path: string
  method: string
  enabled: boolean
  config: WireConfig
  operation_id: string | null
  folder_path: string | null
  created_at: string
  updated_at: string
}

export type WireConfig =
  | { type: 'mock'; response: WireMockResponse }
  | { type: 'proxy'; proxy: WireProxyConfig }
  | { type: 'webhook'; webhook: WireWebhookConfig }

interface WireMockResponse {
  /** Rust serde rename: TS `response_type` is `type` on the wire */
  type: string
  status_code: number
  headers: Record<string, string> | null
  body: string | null
  delay: number | null
  /** Rust `Option<Vec<…>>` — null means empty in TS */
  variations: WireResponseVariation[] | null
  strict_templates: boolean | null
  /** Rust `Option<Vec<…>>` — null means empty in TS */
  callbacks: WireCallback[] | null
}

interface WireResponseVariation {
  id: string
  status_code: number
  headers: Record<string, string> | null
  body: string | null
  delay: number | null
  weight: number | null
  condition: string | null
  callbacks: WireCallback[] | null
}

interface WireCallback {
  delay_ms: number
  url: string
  method: string
  headers: Record<string, string>
  body: string
}

interface WireProxyConfig {
  target_url: string
  change_origin: boolean
  preserve_host_header: boolean
  follow_redirects: boolean
  max_redirects: number
  timeout: number
  record_responses: boolean
  auth: WireProxyAuth | null
  mode: string
  mock_selection: string
  mock_match: Record<string, string> | null
  path_rewrite: string | null
}

interface WireProxyAuth {
  /** Rust serde rename: TS `api_key` is `apikey` on the wire */
  type: string
  token: string | null
  username: string | null
  password: string | null
  header_name: string | null
}

interface WireWebhookConfig {
  forward_to: string | null
  forward_headers: boolean
  auto_respond: boolean
  response_body: string | null
}

// ---------------------------------------------------------------------------
// Decode — wire → TS
// ---------------------------------------------------------------------------

export function decodeEndpoint(wire: WireEndpoint): Endpoint {
  return {
    id: wire.id,
    project_id: wire.project_id,
    endpoint_type: wire.type as EndpointType,
    name: wire.name,
    path: wire.path,
    method: wire.method as HttpMethod,
    enabled: wire.enabled,
    config: decodeConfig(wire.config),
    operation_id: wire.operation_id ?? null,
    folder_path: wire.folder_path ?? '',
    created_at: wire.created_at,
    updated_at: wire.updated_at,
  }
}

function decodeConfig(wire: WireConfig): Endpoint['config'] {
  switch (wire.type) {
    case 'mock': {
      const r = wire.response
      return {
        response_type: r.type as ResponseType,
        status_code: r.status_code,
        headers: r.headers ?? {},
        body: r.body ?? '',
        delay: r.delay ?? null,
        variations: (r.variations ?? []).map(decodeVariation),
        strict_templates: r.strict_templates ?? true,
        callbacks: (r.callbacks ?? []).map(decodeCallback),
      } satisfies MockConfig
    }
    case 'proxy': {
      const p = wire.proxy
      return {
        target_url: p.target_url,
        change_origin: p.change_origin,
        preserve_host_header: p.preserve_host_header,
        follow_redirects: p.follow_redirects,
        max_redirects: p.max_redirects,
        timeout: p.timeout,
        record_responses: p.record_responses,
        auth: p.auth ? decodeProxyAuth(p.auth) : null,
        mode: p.mode as ProxyMode,
        mock_selection: p.mock_selection as MockSelection,
        mock_match: p.mock_match,
        path_rewrite: p.path_rewrite,
      } satisfies ProxyConfig
    }
    case 'webhook':
      return wire.webhook satisfies WebhookConfig
    default: {
      // Exhaustiveness guard — helps catch new variants at compile time
      const unknownType = (wire as { type: string }).type
      const _: never = wire
      void _
      throw new Error(`Unknown endpoint config type: ${unknownType}`)
    }
  }
}

function decodeVariation(wire: WireResponseVariation): ResponseVariation {
  return {
    id: wire.id,
    status_code: wire.status_code,
    headers: wire.headers ?? {},
    body: wire.body ?? '',
    delay: wire.delay ?? null,
    weight: wire.weight ?? null,
    condition: wire.condition ?? null,
    callbacks: (wire.callbacks ?? []).map(decodeCallback),
  }
}

function decodeCallback(wire: WireCallback): Callback {
  return {
    delay_ms: wire.delay_ms,
    url: wire.url,
    method: wire.method,
    headers: wire.headers,
    body: wire.body,
  }
}

function decodeProxyAuth(wire: WireProxyAuth): ProxyAuth {
  const type = wire.type === 'apikey' ? 'api_key' : wire.type
  switch (type) {
    case 'bearer':
      return { type: 'bearer', token: wire.token ?? '' }
    case 'basic':
      return { type: 'basic', username: wire.username ?? '', password: wire.password ?? '' }
    case 'api_key':
      return { type: 'api_key', header_name: wire.header_name ?? 'X-API-Key', token: wire.token ?? '' }
    default:
      return { type: 'bearer', token: wire.token ?? '' }
  }
}

// ---------------------------------------------------------------------------
// Encode — TS → wire
// ---------------------------------------------------------------------------

export function encodeConfig(endpointType: EndpointType, config: Endpoint['config']): WireConfig {
  switch (endpointType) {
    case 'mock': {
      const c = config as MockConfig
      return {
        type: 'mock',
        response: {
          type: c.response_type,
          status_code: c.status_code,
          headers: c.headers,
          body: c.body,
          delay: c.delay,
          variations: c.variations.length > 0 ? c.variations.map(encodeVariation) : null,
          strict_templates: c.strict_templates,
          callbacks: c.callbacks.length > 0 ? c.callbacks : null,
        },
      }
    }
    case 'proxy': {
      const c = config as ProxyConfig
      return {
        type: 'proxy',
        proxy: {
          target_url: c.target_url,
          change_origin: c.change_origin,
          preserve_host_header: c.preserve_host_header,
          follow_redirects: c.follow_redirects,
          max_redirects: c.max_redirects,
          timeout: c.timeout,
          record_responses: c.record_responses,
          auth: c.auth ? encodeProxyAuth(c.auth) : null,
          mode: c.mode,
          mock_selection: c.mock_selection,
          mock_match: c.mock_match,
          path_rewrite: c.path_rewrite,
        },
      }
    }
    case 'webhook': {
      const c = config as WebhookConfig
      return { type: 'webhook', webhook: c }
    }
  }
}

function encodeVariation(v: ResponseVariation): WireResponseVariation {
  return {
    id: v.id,
    status_code: v.status_code,
    headers: v.headers,
    body: v.body,
    delay: v.delay,
    weight: v.weight,
    condition: v.condition,
    callbacks: v.callbacks.length > 0 ? v.callbacks : null,
  }
}

function encodeProxyAuth(auth: ProxyAuth): WireProxyAuth {
  return {
    type: auth.type === 'api_key' ? 'apikey' : auth.type,
    token: 'token' in auth ? auth.token : null,
    username: 'username' in auth ? auth.username : null,
    password: 'password' in auth ? auth.password : null,
    header_name: 'header_name' in auth ? auth.header_name : null,
  }
}

export function encodeNewEndpoint(data: NewEndpoint): Record<string, unknown> {
  return {
    project_id: data.project_id,
    type: data.endpoint_type,
    name: data.name,
    path: data.path,
    method: data.method,
    config: encodeConfig(data.endpoint_type, data.config),
    operation_id: data.operation_id ?? null,
  }
}

export function encodeUpdateData(data: UpdateEndpointData, endpointType?: EndpointType): Record<string, unknown> {
  const wireData: Record<string, unknown> = {}
  if (data.name !== undefined) wireData.name = data.name
  if (data.path !== undefined) wireData.path = data.path
  if (data.method !== undefined) wireData.method = data.method
  if (data.enabled !== undefined) wireData.enabled = data.enabled
  if (data.config !== undefined && endpointType) {
    wireData.config = encodeConfig(endpointType, data.config)
  }
  return wireData
}
