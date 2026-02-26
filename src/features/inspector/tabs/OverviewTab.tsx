import type { ApiRequest } from '@/shared/types'
import { KeyValueGrid } from '../KeyValueGrid'
import { JsonViewer } from '../JsonViewer'

interface OverviewTabProps {
  request: ApiRequest
}

export function OverviewTab({ request }: OverviewTabProps) {
  const overview: Record<string, string> = {
    Method: request.method,
    Path: request.path,
    Status: String(request.status_code),
    Duration: request.duration !== null ? `${request.duration}ms` : '--',
    Timestamp: new Date(request.timestamp).toLocaleString(),
    IP: request.ip ?? '--',
  }

  if (request.endpoint_id) {
    overview['Endpoint ID'] = request.endpoint_id
  }

  return (
    <div className="space-y-4 p-3">
      <section>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Overview</h3>
        <KeyValueGrid entries={overview} />
      </section>

      {Object.keys(request.query).length > 0 && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Query Parameters</h3>
          <KeyValueGrid entries={request.query} />
        </section>
      )}

      {request.response_body && (
        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-2">Response Body</h3>
          <JsonViewer data={request.response_body} />
        </section>
      )}
    </div>
  )
}
