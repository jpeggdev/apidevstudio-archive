import type { Endpoint } from '@/shared/types'

export function ProxyConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  return (
    <div className="p-4 text-sm text-text-2">
      Proxy config for: {endpoint.name}
    </div>
  )
}
