import { useState } from 'react'
import type { Endpoint, MockConfig, ProxyConfig, WebhookConfig } from '@/shared/types'
import { useServerStore } from '@/shared/stores'
import { JsonViewer } from '@/features/inspector/JsonViewer'
import { MethodBadge } from '@/features/inspector/badges'

const STATUS_TEXT: Record<number, string> = {
  200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content',
  301: 'Moved Permanently', 302: 'Found', 304: 'Not Modified',
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
  404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict',
  422: 'Unprocessable Entity', 429: 'Too Many Requests',
  500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable',
}

function statusColor(code: number): string {
  if (code >= 500) return 'text-red'
  if (code >= 400) return 'text-yellow'
  if (code >= 300) return 'text-text-1'
  return 'text-green'
}

function contentFormat(contentType: string | null): string {
  if (!contentType) return 'JSON'
  if (contentType.includes('json')) return 'JSON'
  if (contentType.includes('xml')) return 'XML'
  if (contentType.includes('html')) return 'HTML'
  return 'text'
}

function formatTimestamp(ts: string): string {
  const d = new Date(ts)
  const date = d.toLocaleDateString('sv-SE')
  const time = d.toLocaleTimeString('en-GB', { hour12: false })
  const ms = String(d.getMilliseconds()).padStart(3, '0')
  return `${date} ${time}.${ms}`
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <span className="font-mono text-text-2">{label}</span>
      {children}
    </>
  )
}

function Value({ children }: { children: React.ReactNode }) {
  return <span className="font-mono font-semibold text-text-0">{children}</span>
}

export function EndpointOverviewTab({ endpoint }: { endpoint: Endpoint }) {
  if (endpoint.endpoint_type === 'mock') return <MockOverview endpoint={endpoint} />
  if (endpoint.endpoint_type === 'proxy') return <ProxyOverview endpoint={endpoint} />
  return <WebhookOverview endpoint={endpoint} />
}

function MockOverview({ endpoint }: { endpoint: Endpoint }) {
  const config = endpoint.config as MockConfig
  const ct = config.headers['content-type'] ?? config.headers['Content-Type'] ?? null
  const statusText = STATUS_TEXT[config.status_code] ?? ''

  return (
    <div className="space-y-4 p-3">
      <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[12px]">
        <Row label="Status">
          <span className={`font-mono font-bold ${statusColor(config.status_code)}`}>
            {config.status_code}{statusText ? ` ${statusText}` : ''}
          </span>
        </Row>
        <Row label="Delay"><Value>{config.delay !== null ? `${config.delay}ms` : 'None'}</Value></Row>
        <Row label="Timestamp"><Value>{formatTimestamp(endpoint.updated_at)}</Value></Row>
        <Row label="Strategy"><Value>Mock {'\u2014'} {config.response_type} {contentFormat(ct)}</Value></Row>
        {ct && <Row label="Content-Type"><Value>{ct}</Value></Row>}
        <Row label="Matched">
          <span className="flex items-center gap-1.5">
            <MethodBadge method={endpoint.method} />
            <span className="font-mono font-semibold text-text-0">{endpoint.path}</span>
          </span>
        </Row>
      </div>

      {config.body && (
        <section>
          <h3 className="mb-2 text-[11px] font-medium text-text-2">Response Body</h3>
          <JsonViewer data={config.body} />
        </section>
      )}

      <div className="flex items-center gap-4 pt-1">
        <TestEndpointButton endpoint={endpoint} />
        <button className="text-[12px] font-medium text-accent hover:underline">
          Edit Endpoint &rarr;
        </button>
      </div>
    </div>
  )
}

function ProxyOverview({ endpoint }: { endpoint: Endpoint }) {
  const config = endpoint.config as ProxyConfig

  return (
    <div className="space-y-4 p-3">
      <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[12px]">
        <Row label="Target"><Value>{config.target_url}</Value></Row>
        <Row label="Mode"><Value>{config.mode === 'live' ? 'Live' : 'Mock'}</Value></Row>
        <Row label="Timeout"><Value>{config.timeout}ms</Value></Row>
        <Row label="Timestamp"><Value>{formatTimestamp(endpoint.updated_at)}</Value></Row>
        <Row label="Strategy"><Value>Proxy {'\u2014'} {config.mode}</Value></Row>
        <Row label="Matched">
          <span className="flex items-center gap-1.5">
            <MethodBadge method={endpoint.method} />
            <span className="font-mono font-semibold text-text-0">{endpoint.path}</span>
          </span>
        </Row>
      </div>

      <div className="flex items-center gap-4 pt-1">
        <TestEndpointButton endpoint={endpoint} />
        <button className="text-[12px] font-medium text-accent hover:underline">
          Edit Endpoint &rarr;
        </button>
      </div>
    </div>
  )
}

function WebhookOverview({ endpoint }: { endpoint: Endpoint }) {
  const config = endpoint.config as WebhookConfig

  return (
    <div className="space-y-4 p-3">
      <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[12px]">
        <Row label="Strategy"><Value>Webhook</Value></Row>
        <Row label="Auto Respond"><Value>{config.auto_respond ? 'Yes' : 'No'}</Value></Row>
        {config.forward_to && <Row label="Forward To"><Value>{config.forward_to}</Value></Row>}
        <Row label="Timestamp"><Value>{formatTimestamp(endpoint.updated_at)}</Value></Row>
        <Row label="Matched">
          <span className="flex items-center gap-1.5">
            <MethodBadge method={endpoint.method} />
            <span className="font-mono font-semibold text-text-0">{endpoint.path}</span>
          </span>
        </Row>
      </div>

      {config.response_body && (
        <section>
          <h3 className="mb-2 text-[11px] font-medium text-text-2">Response Body</h3>
          <JsonViewer data={config.response_body} />
        </section>
      )}

      <div className="flex items-center gap-4 pt-1">
        <TestEndpointButton endpoint={endpoint} />
        <button className="text-[12px] font-medium text-accent hover:underline">
          Edit Endpoint &rarr;
        </button>
      </div>
    </div>
  )
}

function resolvePath(path: string): string {
  return path.replace(/:([^/]+)/g, 'test')
}

function TestEndpointButton({ endpoint }: { endpoint: Endpoint }) {
  const [testing, setTesting] = useState(false)
  const isRunning = useServerStore((s) => s.isRunning)
  const port = useServerStore((s) => s.port)
  const https = useServerStore((s) => s.https)

  async function test() {
    if (!isRunning || !port) return
    setTesting(true)
    try {
      const protocol = https ? 'https' : 'http'
      const url = `${protocol}://localhost:${port}${resolvePath(endpoint.path)}`
      const hasBody = ['POST', 'PUT', 'PATCH'].includes(endpoint.method)
      const headers: Record<string, string> = {}
      let body: string | undefined

      if (hasBody && endpoint.endpoint_type === 'mock') {
        const config = endpoint.config as MockConfig
        body = config.body || undefined
        const ct = config.headers['content-type'] ?? config.headers['Content-Type']
        if (ct) headers['Content-Type'] = ct
      }

      if (hasBody && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json'
      }

      await fetch(url, {
        method: endpoint.method,
        headers: Object.keys(headers).length > 0 ? headers : undefined,
        body,
      })
    } catch {
      // Request logged in feed regardless
    } finally {
      setTesting(false)
    }
  }

  if (!isRunning) {
    return (
      <span className="text-[12px] text-text-2">Server not running</span>
    )
  }

  return (
    <button
      disabled={testing}
      onClick={test}
      className="text-[12px] font-medium text-accent hover:underline disabled:opacity-50"
    >
      {testing ? 'Sending\u2026' : 'Test Endpoint \u2192'}
    </button>
  )
}
