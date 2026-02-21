import { useMemo } from 'react'
import { Plus, Search } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { useEndpointStore, useProjectStore } from '@/shared/stores'
import { EndpointGroup } from './EndpointGroup'
import type { EndpointType } from '@/shared/types'

const ENDPOINT_TYPES: EndpointType[] = ['mock', 'proxy', 'webhook']

interface EndpointSidebarProps {
  onCreateClick: () => void
}

export function EndpointSidebar({ onCreateClick }: EndpointSidebarProps) {
  const activeProject = useProjectStore((s) => s.activeProject)
  const endpoints = useEndpointStore((s) => s.endpoints)
  const search = useEndpointStore((s) => s.search)
  const setSearch = useEndpointStore((s) => s.setSearch)

  const filtered = useMemo(() => {
    if (!search) return endpoints
    const q = search.toLowerCase()
    return endpoints.filter(
      (ep) =>
        ep.name.toLowerCase().includes(q) ||
        ep.path.toLowerCase().includes(q)
    )
  }, [endpoints, search])

  const grouped = useMemo(() => {
    const map = new Map<EndpointType, typeof filtered>()
    for (const type of ENDPOINT_TYPES) {
      map.set(type, filtered.filter((ep) => ep.endpoint_type === type))
    }
    return map
  }, [filtered])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 px-2 pb-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-3" />
          <Input
            className="h-7 pl-7 text-xs"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={onCreateClick}
          disabled={!activeProject}
          aria-label="Create endpoint"
        >
          <Plus size={16} />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto px-1">
        {ENDPOINT_TYPES.map((type) => (
          <EndpointGroup
            key={type}
            type={type}
            endpoints={grouped.get(type) ?? []}
          />
        ))}
      </div>
    </div>
  )
}
