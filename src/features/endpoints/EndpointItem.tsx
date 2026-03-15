import { useEndpointStore } from '@/shared/stores'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/shared/components/ui/context-menu'
import type { Endpoint } from '@/shared/types'
import { MethodBadge } from './MethodBadge'

interface EndpointItemProps {
  endpoint: Endpoint
  onDelete: (endpoint: Endpoint) => void
}

export function EndpointItem({ endpoint, onDelete }: EndpointItemProps) {
  const selectedId = useEndpointStore((s) => s.selectedEndpointId)
  const selectEndpoint = useEndpointStore((s) => s.selectEndpoint)
  const toggleEnabled = useEndpointStore((s) => s.toggleEnabled)
  const isSelected = selectedId === endpoint.id

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          role="button"
          tabIndex={0}
          className={`group flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] cursor-default ${
            isSelected
              ? 'bg-accent/10 text-text-0'
              : 'text-text-1 hover:bg-bg-hover'
          } ${!endpoint.enabled ? 'opacity-50' : ''}`}
          onClick={() => selectEndpoint(endpoint.id)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectEndpoint(endpoint.id) } }}
        >
          <MethodBadge
            method={endpoint.method}
            isWebhook={endpoint.endpoint_type === 'webhook'}
            enabled={endpoint.enabled}
          />
          <span className="truncate flex-1 font-mono">{endpoint.path || endpoint.name}</span>
          <button
            className={`shrink-0 h-3 w-6 rounded-full transition-colors ${
              isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            } ${endpoint.enabled ? 'bg-green-500' : 'bg-zinc-400'}`}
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
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => toggleEnabled(endpoint.id)}>
          {endpoint.enabled ? 'Disable' : 'Enable'}
        </ContextMenuItem>
        <ContextMenuItem
          className="text-destructive focus:text-destructive"
          onClick={() => onDelete(endpoint)}
        >
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
