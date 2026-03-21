import type { ApiRequest } from '@/shared/types'
import { useUiStore, useEndpointStore } from '@/shared/stores'
import { KeyValueGrid } from '../KeyValueGrid'
import { JsonViewer } from '../JsonViewer'
import { MethodBadge, StatusBadge } from '../badges'

interface OverviewTabProps {
  request: ApiRequest
}

const STATUS_TEXT: Record<number, string> = {
  200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content',
  301: 'Moved Permanently', 302: 'Found', 304: 'Not Modified',
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
  404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict',
  422: 'Unprocessable Entity', 429: 'Too Many Requests',
  500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable',
}

export function OverviewTab({ request }: OverviewTabProps) {
  const endpoint = useEndpointStore((s) =>
    s.endpoints.find((ep) => ep.id === request.endpoint_id)
  )
  const statusText = STATUS_TEXT[request.status_code] ?? ''
  const contentType = request.response_headers?.['content-type']
    ?? request.response_headers?.['Content-Type']
    ?? null

  const overview: Record<string, string> = {
    Duration: request.duration !== null ? `${request.duration}ms` : '--',
    Timestamp: formatTimestamp(request.timestamp),
  }

  if (contentType) {
    overview['Content-Type'] = contentType
  }

  return (
    <div className="space-y-4 p-3">
      <section>
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-[12px]">
          <span className="font-mono text-text-2">Status</span>
          <StatusBadge code={request.status_code} text={statusText} />
          {request.endpoint_id && (
            <>
              <span className="font-mono text-text-2">Matched</span>
              <span className="inline-flex items-center gap-1.5">
                <MethodBadge method={endpoint?.method ?? request.method} />
                <span className="font-mono text-text-0">
                  {endpoint ? `${endpoint.name} — ${endpoint.path}` : request.path}
                </span>
              </span>
            </>
          )}
        </div>
        <KeyValueGrid entries={overview} />
      </section>

      {Object.keys(request.query).length > 0 && (
        <section>
          <h3 className="mb-2 text-[13px] font-medium text-text-2">Query Parameters</h3>
          <KeyValueGrid entries={request.query} />
        </section>
      )}

      {request.response_body && (
        <section>
          <h3 className="mb-2 text-[13px] font-medium text-text-2">Response Body</h3>
          <JsonViewer data={request.response_body} />
        </section>
      )}

      {request.endpoint_id && (
        <div className="pt-1">
          <button
            className="text-[12px] font-medium text-accent hover:underline"
            onClick={() => {
              useEndpointStore.getState().selectEndpoint(request.endpoint_id!)
              useUiStore.getState().setActiveSection('endpoints')
            }}
          >
            Edit Endpoint &rarr;
          </button>
        </div>
      )}
    </div>
  )
}

function formatTimestamp(ts: string): string {
  const d = new Date(ts)
  const date = d.toLocaleDateString('sv-SE')
  const time = d.toLocaleTimeString('en-GB', { hour12: false })
  const ms = String(d.getMilliseconds()).padStart(3, '0')
  return `${date} ${time}.${ms}`
}
