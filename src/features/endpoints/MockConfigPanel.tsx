import type { Endpoint } from '@/shared/types'

export function MockConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  return (
    <div className="p-4 text-sm text-text-2">
      Mock config for: {endpoint.name}
    </div>
  )
}
