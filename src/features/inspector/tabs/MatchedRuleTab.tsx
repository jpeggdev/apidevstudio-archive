import type { ApiRequest } from '@/shared/types'
import { Badge } from '@/shared/components/ui/badge'
import { useEndpointStore } from '@/shared/stores'
import { MethodBadge } from '../badges'

interface MatchedRuleTabProps {
  request: ApiRequest
}

const TYPE_LABELS: Record<string, string> = {
  mock: 'Mock',
  proxy: 'Proxy',
  webhook: 'Webhook',
}

export function MatchedRuleTab({ request }: MatchedRuleTabProps) {
  const endpoint = useEndpointStore((s) =>
    s.endpoints.find((ep) => ep.id === request.endpoint_id)
  )

  if (!request.endpoint_id) {
    return (
      <div className="flex h-full items-center justify-center p-3 text-sm text-text-2">
        No endpoint matched this request
      </div>
    )
  }

  return (
    <div className="space-y-4 p-3">
      <section>
        <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-text-2">Matched Endpoint</h3>
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12px]">
          <span className="font-mono text-text-2">Name</span>
          <span className="font-mono text-text-0">{endpoint?.name ?? request.endpoint_id}</span>
          <span className="font-mono text-text-2">Route</span>
          <span className="flex items-center gap-1.5">
            <MethodBadge method={endpoint?.method ?? request.method} />
            <span className="font-mono text-text-0">{endpoint?.path ?? request.path}</span>
          </span>
          <span className="font-mono text-text-2">Type</span>
          <span className="font-mono text-text-0">{endpoint ? (TYPE_LABELS[endpoint.endpoint_type] ?? endpoint.endpoint_type) : '--'}</span>
          <span className="font-mono text-text-2">Recording</span>
          <span className="font-mono text-text-0">{request.is_recording ? 'Yes' : 'No'}</span>
        </div>
      </section>

      {request.tags.length > 0 && (
        <section>
          <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-text-2">Tags</h3>
          <div className="flex flex-wrap gap-1">
            {request.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-[13px]">
                {tag}
              </Badge>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
