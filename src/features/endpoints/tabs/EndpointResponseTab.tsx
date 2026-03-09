import { useState, useEffect } from 'react'
import type { Endpoint, ApiRequest } from '@/shared/types'
import { requestCommands } from '@/services/tauri'

const STATUS_TEXT: Record<number, string> = {
  200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content',
  301: 'Moved Permanently', 302: 'Found', 304: 'Not Modified',
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
  404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict',
  422: 'Unprocessable Entity', 429: 'Too Many Requests',
  500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable',
}

function statusColor(code: number): string {
  if (code >= 500) return 'text-red'
  if (code >= 400) return 'text-yellow'
  if (code >= 300) return 'text-text-1'
  return 'text-green'
}

export function EndpointResponseTab({ endpoint }: { endpoint: Endpoint }) {
  const [request, setRequest] = useState<ApiRequest | null>(null)

  useEffect(() => {
    requestCommands
      .list(endpoint.project_id, { starred_only: false, limit: 100 })
      .then((requests) => {
        const match = requests.find((r) => r.endpoint_id === endpoint.id)
        setRequest(match ?? null)
      })
      .catch(() => {})
  }, [endpoint.id, endpoint.project_id])

  if (!request) {
    return (
      <div className="p-3 text-[13px] text-text-2">
        No captured responses yet
      </div>
    )
  }

  const statusText = STATUS_TEXT[request.status_code] ?? ''

  return (
    <div className="p-3">
      <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[12px]">
        <span className="font-mono text-text-2">Status</span>
        <span className={`font-mono font-bold ${statusColor(request.status_code)}`}>
          {request.status_code}{statusText ? ` ${statusText}` : ''}
        </span>

        {request.response_headers && Object.entries(request.response_headers).map(([key, value]) => (
          <div key={key} className="contents">
            <span className="font-mono text-text-2">{key}</span>
            <span className="font-mono font-semibold text-text-0 break-all">{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
