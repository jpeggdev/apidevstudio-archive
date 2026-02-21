import { useEndpointStore } from '@/shared/stores'
import { Badge } from '@/shared/components/ui/badge'
import type { Endpoint, HttpMethod } from '@/shared/types'

const METHOD_COLORS: Record<HttpMethod, string> = {
  GET: 'bg-green-600 text-white',
  POST: 'bg-blue-600 text-white',
  PUT: 'bg-yellow-600 text-white',
  PATCH: 'bg-orange-600 text-white',
  DELETE: 'bg-red-600 text-white',
  OPTIONS: 'bg-zinc-500 text-white',
  HEAD: 'bg-zinc-500 text-white',
}

interface EndpointItemProps {
  endpoint: Endpoint
}

export function EndpointItem({ endpoint }: EndpointItemProps) {
  const selectedId = useEndpointStore((s) => s.selectedEndpointId)
  const selectEndpoint = useEndpointStore((s) => s.selectEndpoint)
  const toggleEnabled = useEndpointStore((s) => s.toggleEnabled)
  const isSelected = selectedId === endpoint.id

  return (
    <button
      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm ${
        isSelected
          ? 'bg-accent text-accent-foreground'
          : 'text-text-1 hover:bg-bg-hover'
      } ${!endpoint.enabled ? 'opacity-50' : ''}`}
      onClick={() => selectEndpoint(endpoint.id)}
    >
      <Badge
        className={`${METHOD_COLORS[endpoint.method]} shrink-0 px-1 py-0 text-[10px] font-bold leading-4 rounded`}
      >
        {endpoint.method.slice(0, 3)}
      </Badge>
      <span className="truncate flex-1">{endpoint.name || endpoint.path}</span>
      <button
        className={`shrink-0 h-3 w-6 rounded-full transition-colors ${
          endpoint.enabled ? 'bg-green-500' : 'bg-zinc-400'
        }`}
        onClick={(e) => {
          e.stopPropagation()
          toggleEnabled(endpoint.id)
        }}
        aria-label={endpoint.enabled ? 'Disable endpoint' : 'Enable endpoint'}
      >
        <span
          className={`block h-2.5 w-2.5 rounded-full bg-white shadow transition-transform ${
            endpoint.enabled ? 'translate-x-3' : 'translate-x-0.5'
          }`}
        />
      </button>
    </button>
  )
}
