import { useEndpointStore } from '@/shared/stores'
import { MockConfigPanel } from './MockConfigPanel'
import { ProxyConfigPanel } from './ProxyConfigPanel'
import { WebhookConfigPanel } from './WebhookConfigPanel'

export function EndpointConfig() {
  const endpoints = useEndpointStore((s) => s.endpoints)
  const selectedId = useEndpointStore((s) => s.selectedEndpointId)
  const endpoint = endpoints.find((ep) => ep.id === selectedId)

  if (!endpoint) {
    return (
      <div className="flex h-full items-center justify-center text-text-2 text-sm">
        Select an endpoint to configure
      </div>
    )
  }

  switch (endpoint.endpoint_type) {
    case 'mock':
      return <MockConfigPanel endpoint={endpoint} />
    case 'proxy':
      return <ProxyConfigPanel endpoint={endpoint} />
    case 'webhook':
      return <WebhookConfigPanel endpoint={endpoint} />
  }
}
