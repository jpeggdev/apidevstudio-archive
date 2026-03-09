import type { ApiRequest } from '@/shared/types'
import { KeyValueGrid } from '../KeyValueGrid'
import { JsonViewer } from '../JsonViewer'

interface RequestTabProps {
  request: ApiRequest
}

export function RequestTab({ request }: RequestTabProps) {
  return (
    <div className="space-y-4 p-3">
      <section>
        <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-text-2">Headers</h3>
        <KeyValueGrid entries={request.headers} emptyMessage="No headers" />
      </section>

      {Object.keys(request.query).length > 0 && (
        <section>
          <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-text-2">Query Parameters</h3>
          <KeyValueGrid entries={request.query} />
        </section>
      )}

      {request.body && (
        <section>
          <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-text-2">Body</h3>
          <JsonViewer data={request.body} />
        </section>
      )}
    </div>
  )
}
