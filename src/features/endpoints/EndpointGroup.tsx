import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { EndpointItem } from './EndpointItem'
import type { Endpoint, EndpointType } from '@/shared/types'

const TYPE_LABELS: Record<EndpointType, string> = {
  mock: 'Mock',
  proxy: 'Proxy',
  webhook: 'Webhook',
}

interface EndpointGroupProps {
  type: EndpointType
  endpoints: Endpoint[]
}

export function EndpointGroup({ type, endpoints }: EndpointGroupProps) {
  const [open, setOpen] = useState(true)

  if (endpoints.length === 0) return null

  // Group by folder_path
  const folders = new Map<string, Endpoint[]>()
  for (const ep of endpoints) {
    const folder = ep.folder_path || ''
    if (!folders.has(folder)) folders.set(folder, [])
    folders.get(folder)!.push(ep)
  }

  // Sort folders: root first, then alphabetically
  const sortedFolders = [...folders.entries()].sort(([a], [b]) => {
    if (a === '') return -1
    if (b === '') return 1
    return a.localeCompare(b)
  })

  return (
    <div>
      <button
        className="flex w-full items-center gap-1 px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-text-2 hover:text-text-1"
        onClick={() => setOpen(!open)}
      >
        <ChevronRight
          size={14}
          className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
        />
        <span>{TYPE_LABELS[type]}</span>
        <span className="ml-auto text-[10px] font-normal text-text-3">
          {endpoints.length}
        </span>
      </button>
      {open && (
        <div className="pl-2">
          {sortedFolders.map(([folder, eps]) => (
            <div key={folder}>
              {folder && (
                <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-text-3">
                  {folder}
                </div>
              )}
              {eps.map((ep) => (
                <EndpointItem key={ep.id} endpoint={ep} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
