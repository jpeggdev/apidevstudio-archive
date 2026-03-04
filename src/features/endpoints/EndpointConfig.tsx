import { useEndpointStore, useProjectStore } from '@/shared/stores'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import { MethodBadge } from '@/features/inspector/badges'
import { MockConfigPanel } from './MockConfigPanel'
import { ProxyConfigPanel } from './ProxyConfigPanel'
import { WebhookConfigPanel } from './WebhookConfigPanel'
import type { Endpoint, ProxyConfig } from '@/shared/types'

const TYPE_LABELS: Record<string, string> = {
  mock: 'Mock server',
  proxy: 'Proxy',
  webhook: 'Webhook',
}

function RoutingBar({ endpoint, port }: { endpoint: Endpoint; port: number }) {
  const label = TYPE_LABELS[endpoint.endpoint_type] ?? endpoint.endpoint_type
  const targetUrl = endpoint.endpoint_type === 'proxy'
    ? (endpoint.config as ProxyConfig).target_url
    : null

  let targetHost: string | null = null
  if (targetUrl) {
    try { targetHost = new URL(targetUrl).host } catch { targetHost = targetUrl }
  }

  return (
    <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
      <span className="rounded bg-green/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-green">
        localhost:{port}
      </span>
      {targetHost && (
        <>
          <span className="text-[10px] text-text-2">{'\u2192'}</span>
          <span className="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
            {targetHost}
          </span>
        </>
      )}
      <span className="text-[11px] text-text-2">{label}</span>
    </div>
  )
}

export function EndpointConfig() {
  const endpoints = useEndpointStore((s) => s.endpoints)
  const selectedId = useEndpointStore((s) => s.selectedEndpointId)
  const endpoint = endpoints.find((ep) => ep.id === selectedId)
  const port = useProjectStore((s) => s.activeProject?.port ?? 3000)

  if (!endpoint) {
    return <DetailEmptyState message="Select an endpoint to configure" />
  }

  if (endpoint.endpoint_type === 'mock') {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
          <MethodBadge method={endpoint.method} />
          <span className="font-mono text-[12px] font-medium text-text-0">
            {endpoint.path}
          </span>
        </div>
        <RoutingBar endpoint={endpoint} port={port} />
        <div className="border-b border-border" />
        <MockConfigPanel endpoint={endpoint} />
      </div>
    )
  }

  if (endpoint.endpoint_type === 'proxy') {
    return (
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
          <MethodBadge method={endpoint.method} />
          <span className="font-mono text-[12px] font-medium text-text-0">
            {endpoint.path}
          </span>
        </div>
        <RoutingBar endpoint={endpoint} port={port} />
        <div className="border-b border-border" />
        <ProxyConfigPanel endpoint={endpoint} />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
        <MethodBadge method={endpoint.method} />
        <span className="font-mono text-[12px] font-medium text-text-0">
          {endpoint.path}
        </span>
      </div>
      <RoutingBar endpoint={endpoint} port={port} />
      <div className="border-b border-border" />
      <WebhookConfigPanel endpoint={endpoint} />
    </div>
  )
}
