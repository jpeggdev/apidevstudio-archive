import { useEndpointStore } from '@/shared/stores'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/components/ui/tabs'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import { MethodBadge } from '@/features/inspector/badges'
import { MockConfigPanel } from './MockConfigPanel'
import { ProxyConfigPanel } from './ProxyConfigPanel'
import { WebhookConfigPanel } from './WebhookConfigPanel'
import { EndpointRequestTab } from './tabs/EndpointRequestTab'
import { EndpointResponseTab } from './tabs/EndpointResponseTab'
import { EndpointMatchedRuleTab } from './tabs/EndpointMatchedRuleTab'
import { useState } from 'react'

type EndpointInspectorTab = 'overview' | 'request' | 'response' | 'rule'

function ConfigPanel({ endpoint }: { endpoint: ReturnType<typeof useEndpointStore.getState>['endpoints'][number] }) {
  switch (endpoint.endpoint_type) {
    case 'mock':
      return <MockConfigPanel endpoint={endpoint} />
    case 'proxy':
      return <ProxyConfigPanel endpoint={endpoint} />
    case 'webhook':
      return <WebhookConfigPanel endpoint={endpoint} />
  }
}

export function EndpointConfig() {
  const endpoints = useEndpointStore((s) => s.endpoints)
  const selectedId = useEndpointStore((s) => s.selectedEndpointId)
  const endpoint = endpoints.find((ep) => ep.id === selectedId)
  const [activeTab, setActiveTab] = useState<EndpointInspectorTab>('overview')

  if (!endpoint) {
    return <DetailEmptyState message="Select an endpoint to configure" />
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
        <MethodBadge method={endpoint.method} />
        <span className="font-mono text-[12px] font-medium text-text-0">
          {endpoint.path}
        </span>
      </div>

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
            <ConfigPanel endpoint={endpoint} />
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
