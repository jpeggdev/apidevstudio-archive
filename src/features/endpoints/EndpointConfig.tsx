import { useEndpointStore, useProjectStore } from '@/shared/stores'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/components/ui/tabs'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import { MethodBadge } from '@/features/inspector/badges'
import { MockConfigPanel } from './MockConfigPanel'
import { ProxyConfigPanel } from './ProxyConfigPanel'
import { EndpointOverviewTab } from './tabs/EndpointOverviewTab'
import { EndpointRequestTab } from './tabs/EndpointRequestTab'
import { EndpointResponseTab } from './tabs/EndpointResponseTab'
import { EndpointMatchedRuleTab } from './tabs/EndpointMatchedRuleTab'
import { useState } from 'react'
import type { Endpoint, ProxyConfig } from '@/shared/types'

type EndpointInspectorTab = 'overview' | 'request' | 'response' | 'rule'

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
  const [activeTab, setActiveTab] = useState<EndpointInspectorTab>('overview')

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

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as EndpointInspectorTab)} className="flex min-h-0 flex-1 flex-col">
        <TabsList variant="line" className="mx-3 h-8 gap-0">
          <TabsTrigger value="overview" className="h-7 px-3 text-[11px]">Overview</TabsTrigger>
          <TabsTrigger value="request" className="h-7 px-3 text-[11px]">Request</TabsTrigger>
          <TabsTrigger value="response" className="h-7 px-3 text-[11px]">Response</TabsTrigger>
          <TabsTrigger value="rule" className="h-7 px-3 text-[11px]">Matched Rule</TabsTrigger>
        </TabsList>
        <div className="border-b border-border" />
        <ScrollArea className="min-h-0 flex-1">
          <TabsContent value="overview" className="mt-0">
            <EndpointOverviewTab endpoint={endpoint} />
          </TabsContent>
          <TabsContent value="request" className="mt-0">
            <EndpointRequestTab endpoint={endpoint} />
          </TabsContent>
          <TabsContent value="response" className="mt-0">
            <EndpointResponseTab endpoint={endpoint} />
          </TabsContent>
          <TabsContent value="rule" className="mt-0">
            <EndpointMatchedRuleTab endpoint={endpoint} />
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  )
}
