import type { ApiRequest } from '@/shared/types'
import { KeyValueGrid } from '../KeyValueGrid'
import { JsonViewer } from '../JsonViewer'
import { StatusBadge } from '../badges'

interface ResponseTabProps {
  request: ApiRequest
}

export function ResponseTab({ request }: ResponseTabProps) {
  return (
    <div className="space-y-4 p-3">
      <section>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Status</h3>
        <StatusBadge code={request.status_code} />
        {request.duration !== null && (
          <span className="ml-2 text-[12px] text-text-2">{request.duration}ms</span>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Response Headers</h3>
        <KeyValueGrid entries={request.response_headers ?? {}} emptyMessage="No headers" />
      </section>

      {request.response_body && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Response Body</h3>
          <JsonViewer data={request.response_body} />
        </section>
      )}
    </div>
  )
}
