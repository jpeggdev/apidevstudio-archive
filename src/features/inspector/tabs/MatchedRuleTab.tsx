import type { ApiRequest } from '@/shared/types'
import { Badge } from '@/shared/components/ui/badge'

interface MatchedRuleTabProps {
  request: ApiRequest
}

export function MatchedRuleTab({ request }: MatchedRuleTabProps) {
  if (!request.endpoint_id) {
    return (
      <div className="flex h-full items-center justify-center p-3 text-[12px] text-text-2">
        No endpoint matched this request
      </div>
    )
  }

  return (
    <div className="space-y-4 p-3">
      <section>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Matched Endpoint</h3>
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
          <span className="font-mono text-text-2">Endpoint ID</span>
          <span className="font-mono text-text-0">{request.endpoint_id}</span>
          <span className="font-mono text-text-2">Recording</span>
          <span className="font-mono text-text-0">{request.is_recording ? 'Yes' : 'No'}</span>
        </div>
      </section>

      {request.tags.length > 0 && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Tags</h3>
          <div className="flex flex-wrap gap-1">
            {request.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-[11px]">
                {tag}
              </Badge>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
