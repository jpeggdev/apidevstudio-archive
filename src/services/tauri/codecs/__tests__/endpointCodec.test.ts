import { describe, it, expect } from 'vitest'
import {
  decodeEndpoint,
  encodeConfig,
  encodeNewEndpoint,
  encodeUpdateData,
} from '../endpointCodec'
import type { WireEndpoint } from '../endpointCodec'
import type { Endpoint, MockConfig, ProxyConfig, WebhookConfig } from '@/shared/types'
import type { NewEndpoint, UpdateEndpointData } from '../../ports/IEndpointPort'

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const wireMockEndpoint: WireEndpoint = {
  id: 'ep-1',
  project_id: 'proj-1',
  type: 'mock',
  name: 'List Users',
  path: '/api/users',
  method: 'GET',
  enabled: true,
  config: {
    type: 'mock',
    response: {
      type: 'static',
      status_code: 200,
      headers: { 'Content-Type': 'application/json' },
      body: '[]',
      delay: null,
      variations: null,
      strict_templates: true,
      callbacks: null,
    },
  },
  operation_id: null,
  folder_path: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const wireProxyEndpoint: WireEndpoint = {
  id: 'ep-2',
  project_id: 'proj-1',
  type: 'proxy',
  name: 'Proxy Users',
  path: '/proxy/users',
  method: 'POST',
  enabled: false,
  config: {
    type: 'proxy',
    proxy: {
      target_url: 'https://api.example.com',
      change_origin: true,
      preserve_host_header: false,
      follow_redirects: true,
      max_redirects: 3,
      timeout: 30000,
      record_responses: false,
      auth: { type: 'apikey', token: 'secret', username: null, password: null, header_name: 'X-API-Key' },
      mode: 'live',
      mock_selection: 'most_recent',
      mock_match: null,
      path_rewrite: null,
    },
  },
  operation_id: 'getUserList',
  folder_path: 'auth',
  created_at: '2026-01-02T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
}

const wireWebhookEndpoint: WireEndpoint = {
  id: 'ep-3',
  project_id: 'proj-1',
  type: 'webhook',
  name: 'Receive Webhook',
  path: '/webhooks/events',
  method: 'POST',
  enabled: true,
  config: {
    type: 'webhook',
    webhook: {
      forward_to: 'https://hook.example.com',
      forward_headers: true,
      auto_respond: false,
      response_body: null,
    },
  },
  operation_id: null,
  folder_path: null,
  created_at: '2026-01-03T00:00:00Z',
  updated_at: '2026-01-03T00:00:00Z',
}

// ---------------------------------------------------------------------------
// decodeEndpoint
// ---------------------------------------------------------------------------

describe('decodeEndpoint', () => {
  it('maps wire `type` to TS `endpoint_type`', () => {
    const ep = decodeEndpoint(wireMockEndpoint)
    expect(ep.endpoint_type).toBe('mock')
    expect('type' in ep).toBe(false)
  })

  it('coerces null `folder_path` to empty string', () => {
    const ep = decodeEndpoint(wireMockEndpoint)
    expect(ep.folder_path).toBe('')
  })

  it('preserves non-null folder_path', () => {
    const ep = decodeEndpoint(wireProxyEndpoint)
    expect(ep.folder_path).toBe('auth')
  })

  it('preserves operation_id', () => {
    expect(decodeEndpoint(wireMockEndpoint).operation_id).toBeNull()
    expect(decodeEndpoint(wireProxyEndpoint).operation_id).toBe('getUserList')
  })

  describe('mock config', () => {
    it('maps wire `response.type` to TS `response_type`', () => {
      const config = decodeEndpoint(wireMockEndpoint).config as MockConfig
      expect(config.response_type).toBe('static')
    })

    it('coerces null `variations` to empty array', () => {
      const config = decodeEndpoint(wireMockEndpoint).config as MockConfig
      expect(config.variations).toEqual([])
    })

    it('coerces null `callbacks` to empty array', () => {
      const config = decodeEndpoint(wireMockEndpoint).config as MockConfig
      expect(config.callbacks).toEqual([])
    })

    it('coerces null `headers` to empty object', () => {
      const wire: WireEndpoint = {
        ...wireMockEndpoint,
        config: {
          type: 'mock',
          response: { ...wireMockEndpoint.config.response as never, headers: null },
        },
      }
      const config = decodeEndpoint(wire).config as MockConfig
      expect(config.headers).toEqual({})
    })

    it('coerces null `body` to empty string', () => {
      const wire: WireEndpoint = {
        ...wireMockEndpoint,
        config: {
          type: 'mock',
          response: { ...wireMockEndpoint.config.response as never, body: null },
        },
      }
      const config = decodeEndpoint(wire).config as MockConfig
      expect(config.body).toBe('')
    })

    it('defaults strict_templates to true when null', () => {
      const wire: WireEndpoint = {
        ...wireMockEndpoint,
        config: {
          type: 'mock',
          response: { ...wireMockEndpoint.config.response as never, strict_templates: null },
        },
      }
      const config = decodeEndpoint(wire).config as MockConfig
      expect(config.strict_templates).toBe(true)
    })

    it('decodes non-empty variations, coercing per-variation null fields', () => {
      const wire: WireEndpoint = {
        ...wireMockEndpoint,
        config: {
          type: 'mock',
          response: {
            ...wireMockEndpoint.config.response as never,
            variations: [
              {
                id: 'var-1',
                status_code: 404,
                headers: null,
                body: null,
                delay: null,
                weight: null,
                condition: null,
                callbacks: null,
              },
            ],
          },
        },
      }
      const config = decodeEndpoint(wire).config as MockConfig
      expect(config.variations).toHaveLength(1)
      expect(config.variations[0].headers).toEqual({})
      expect(config.variations[0].body).toBe('')
      expect(config.variations[0].callbacks).toEqual([])
    })
  })

  describe('proxy config', () => {
    it('maps wire `apikey` auth type to TS `api_key`', () => {
      const config = decodeEndpoint(wireProxyEndpoint).config as ProxyConfig
      expect(config.auth?.type).toBe('api_key')
    })

    it('populates api_key auth fields', () => {
      const config = decodeEndpoint(wireProxyEndpoint).config as ProxyConfig
      expect(config.auth).toEqual({ type: 'api_key', header_name: 'X-API-Key', token: 'secret' })
    })

    it('decodes bearer auth', () => {
      const wire: WireEndpoint = {
        ...wireProxyEndpoint,
        config: {
          type: 'proxy',
          proxy: {
            ...wireProxyEndpoint.config.proxy as never,
            auth: { type: 'bearer', token: 'tok', username: null, password: null, header_name: null },
          },
        },
      }
      const config = decodeEndpoint(wire).config as ProxyConfig
      expect(config.auth).toEqual({ type: 'bearer', token: 'tok' })
    })

    it('decodes basic auth', () => {
      const wire: WireEndpoint = {
        ...wireProxyEndpoint,
        config: {
          type: 'proxy',
          proxy: {
            ...wireProxyEndpoint.config.proxy as never,
            auth: { type: 'basic', token: null, username: 'user', password: 'pass', header_name: null },
          },
        },
      }
      const config = decodeEndpoint(wire).config as ProxyConfig
      expect(config.auth).toEqual({ type: 'basic', username: 'user', password: 'pass' })
    })

    it('decodes null auth as null', () => {
      const wire: WireEndpoint = {
        ...wireProxyEndpoint,
        config: {
          type: 'proxy',
          proxy: { ...wireProxyEndpoint.config.proxy as never, auth: null },
        },
      }
      const config = decodeEndpoint(wire).config as ProxyConfig
      expect(config.auth).toBeNull()
    })
  })

  describe('webhook config', () => {
    it('passes webhook fields through unchanged', () => {
      const config = decodeEndpoint(wireWebhookEndpoint).config as WebhookConfig
      expect(config.forward_to).toBe('https://hook.example.com')
      expect(config.forward_headers).toBe(true)
      expect(config.auto_respond).toBe(false)
      expect(config.response_body).toBeNull()
    })
  })
})

// ---------------------------------------------------------------------------
// encodeConfig
// ---------------------------------------------------------------------------

describe('encodeConfig', () => {
  it('maps TS `response_type` to wire `response.type`', () => {
    const config: MockConfig = {
      response_type: 'sequential',
      status_code: 201,
      headers: {},
      body: '',
      delay: null,
      variations: [],
      strict_templates: false,
      callbacks: [],
    }
    const wire = encodeConfig('mock', config) as { type: 'mock'; response: { type: string } }
    expect(wire.response.type).toBe('sequential')
  })

  it('encodes empty variations as null', () => {
    const config: MockConfig = {
      response_type: 'static',
      status_code: 200,
      headers: {},
      body: '',
      delay: null,
      variations: [],
      strict_templates: true,
      callbacks: [],
    }
    const wire = encodeConfig('mock', config) as { type: 'mock'; response: { variations: null } }
    expect(wire.response.variations).toBeNull()
  })

  it('encodes empty callbacks as null', () => {
    const config: MockConfig = {
      response_type: 'static',
      status_code: 200,
      headers: {},
      body: '',
      delay: null,
      variations: [],
      strict_templates: true,
      callbacks: [],
    }
    const wire = encodeConfig('mock', config) as { type: 'mock'; response: { callbacks: null } }
    expect(wire.response.callbacks).toBeNull()
  })

  it('maps TS `api_key` auth type to wire `apikey`', () => {
    const config: ProxyConfig = {
      target_url: 'https://api.example.com',
      change_origin: true,
      preserve_host_header: false,
      follow_redirects: true,
      max_redirects: 3,
      timeout: 30000,
      record_responses: false,
      auth: { type: 'api_key', header_name: 'X-API-Key', token: 'secret' },
      mode: 'live',
      mock_selection: 'most_recent',
      mock_match: null,
      path_rewrite: null,
    }
    const wire = encodeConfig('proxy', config) as { type: 'proxy'; proxy: { auth: { type: string } } }
    expect(wire.proxy.auth?.type).toBe('apikey')
  })

  it('encodes non-empty variations including per-variation callbacks as null when empty', () => {
    const config: MockConfig = {
      response_type: 'conditional',
      status_code: 200,
      headers: {},
      body: '',
      delay: null,
      variations: [
        {
          id: 'var-1',
          status_code: 404,
          headers: {},
          body: 'not found',
          delay: null,
          weight: null,
          condition: 'status == 404',
          callbacks: [],
        },
      ],
      strict_templates: false,
      callbacks: [],
    }
    const wire = encodeConfig('mock', config) as {
      type: 'mock'
      response: { variations: Array<{ callbacks: null }> }
    }
    expect(wire.response.variations).toHaveLength(1)
    expect(wire.response.variations![0].callbacks).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// encodeNewEndpoint
// ---------------------------------------------------------------------------

describe('encodeNewEndpoint', () => {
  it('maps TS `endpoint_type` to wire `type`', () => {
    const data: NewEndpoint = {
      project_id: 'proj-1',
      endpoint_type: 'mock',
      name: 'New',
      path: '/new',
      method: 'GET',
      config: {
        response_type: 'static',
        status_code: 200,
        headers: {},
        body: '',
        delay: null,
        variations: [],
        strict_templates: true,
        callbacks: [],
      },
    }
    const wire = encodeNewEndpoint(data)
    expect(wire.type).toBe('mock')
    expect('endpoint_type' in wire).toBe(false)
  })

  it('defaults operation_id to null when omitted', () => {
    const data: NewEndpoint = {
      project_id: 'proj-1',
      endpoint_type: 'webhook',
      name: 'Hook',
      path: '/hook',
      method: 'POST',
      config: { forward_to: null, forward_headers: false, auto_respond: false, response_body: null },
    }
    const wire = encodeNewEndpoint(data)
    expect(wire.operation_id).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// encodeUpdateData
// ---------------------------------------------------------------------------

describe('encodeUpdateData', () => {
  it('only includes defined fields', () => {
    const data: UpdateEndpointData = { name: 'Renamed' }
    const wire = encodeUpdateData(data)
    expect(wire).toEqual({ name: 'Renamed' })
    expect('path' in wire).toBe(false)
  })

  it('encodes config when endpointType is provided', () => {
    const mockConfig: MockConfig = {
      response_type: 'static',
      status_code: 204,
      headers: {},
      body: '',
      delay: null,
      variations: [],
      strict_templates: true,
      callbacks: [],
    }
    const data: UpdateEndpointData = { config: mockConfig }
    const wire = encodeUpdateData(data, 'mock')
    expect(wire.config).toBeDefined()
    expect((wire.config as { type: string }).type).toBe('mock')
  })

  it('skips config when endpointType is not provided', () => {
    const mockConfig: MockConfig = {
      response_type: 'static',
      status_code: 200,
      headers: {},
      body: '',
      delay: null,
      variations: [],
      strict_templates: true,
      callbacks: [],
    }
    const data: UpdateEndpointData = { config: mockConfig }
    const wire = encodeUpdateData(data)
    expect('config' in wire).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Roundtrip: decode → encode → decode
// ---------------------------------------------------------------------------

describe('roundtrip', () => {
  it('mock endpoint survives decode → encode → decode', () => {
    const decoded = decodeEndpoint(wireMockEndpoint)
    const reEncoded = encodeConfig(decoded.endpoint_type, decoded.config)
    // Re-wrap in a WireEndpoint and decode again
    const wire2: WireEndpoint = { ...wireMockEndpoint, config: reEncoded }
    const decoded2 = decodeEndpoint(wire2)
    expect(decoded2.config).toEqual(decoded.config)
  })

  it('proxy endpoint with api_key auth survives roundtrip', () => {
    const decoded = decodeEndpoint(wireProxyEndpoint)
    const reEncoded = encodeConfig(decoded.endpoint_type, decoded.config)
    const wire2: WireEndpoint = { ...wireProxyEndpoint, config: reEncoded }
    const decoded2 = decodeEndpoint(wire2)
    expect(decoded2.config).toEqual(decoded.config)
  })

  it('webhook endpoint survives roundtrip', () => {
    const decoded = decodeEndpoint(wireWebhookEndpoint)
    const reEncoded = encodeConfig(decoded.endpoint_type, decoded.config)
    const wire2: WireEndpoint = { ...wireWebhookEndpoint, config: reEncoded }
    const decoded2 = decodeEndpoint(wire2)
    expect(decoded2.config).toEqual(decoded.config)
  })
})
