import type { Endpoint } from '@/shared/types'

export function WebhookConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  return (
    <div className="p-4 text-sm text-text-2">
      Webhook config for: {endpoint.name}
    </div>
  )
}
