import { useState, useEffect } from 'react'
import type { Endpoint, ApiRequest } from '@/shared/types'
import { requestCommands } from '@/services/tauri'

export function EndpointRequestTab({ endpoint }: { endpoint: Endpoint }) {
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

  return (
    <div className="p-3">
      <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[12px]">
        <span className="font-mono text-text-2">Method</span>
        <span className="font-mono font-semibold text-text-0">
          {request?.method ?? endpoint.method}
        </span>

        <span className="font-mono text-text-2">URL</span>
        <span className="font-mono font-semibold text-text-0">
          {request?.path ?? endpoint.path}
        </span>

        {request && Object.entries(request.headers).map(([key, value]) => (
          <div key={key} className="contents">
            <span className="font-mono text-text-2">{key}</span>
            <span className="font-mono font-semibold text-text-0 break-all">{value}</span>
          </div>
        ))}

        {!request && (
          <div className="contents">
            <span className="col-span-2 pt-2 text-[13px] text-text-2">
              No captured requests yet
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
