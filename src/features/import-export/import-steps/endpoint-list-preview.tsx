import { Badge } from '@/shared/components/ui/badge'

const METHOD_COLORS: Record<string, string> = {
  get: 'bg-blue-500/10 text-blue-500',
  post: 'bg-green-500/10 text-green-500',
  put: 'bg-amber-500/10 text-amber-500',
  patch: 'bg-orange-500/10 text-orange-500',
  delete: 'bg-red-500/10 text-red-500',
}

interface EndpointItem {
  path: string
  method: string
  summary?: string
}

const MAX_VISIBLE = 50

interface EndpointListPreviewProps {
  endpoints: EndpointItem[]
}

export function EndpointListPreview({ endpoints }: EndpointListPreviewProps) {
  const visible = endpoints.slice(0, MAX_VISIBLE)
  const remaining = endpoints.length - visible.length

  if (endpoints.length === 0) {
    return <p className="py-4 text-center text-[11px] text-text-2">No endpoints found</p>
  }

  return (
    <div className="space-y-1">
      {visible.map((ep, i) => (
        <div key={i} className="flex items-center gap-2 rounded px-2 py-1 text-[11px]">
          <Badge variant="secondary" className={`font-mono text-[10px] uppercase ${METHOD_COLORS[ep.method.toLowerCase()] ?? ''}`}>
            {ep.method}
          </Badge>
          <span className="min-w-0 truncate font-mono text-text-1">{ep.path}</span>
        </div>
      ))}
      {remaining > 0 && (
        <p className="px-2 text-[11px] text-text-2">and {remaining} more...</p>
      )}
    </div>
  )
}
