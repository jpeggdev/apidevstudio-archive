import { useState, useMemo } from 'react'
import { Plus, Search } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs'
import { useEndpointStore, useProjectStore } from '@/shared/stores'
import { EndpointGroup } from './EndpointGroup'
import { CreateEndpointDialog } from './CreateEndpointDialog'
import { DeleteEndpointDialog, useDeleteEndpoint } from './DeleteEndpointDialog'
import type { Endpoint, EndpointType } from '@/shared/types'

const TAB_LABELS: Record<EndpointType, string> = {
  mock: 'Mock',
  proxy: 'Proxy',
  webhook: 'Webhook',
}

const ENDPOINT_TYPES: EndpointType[] = ['mock', 'proxy', 'webhook']

export function EndpointSidebar() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Endpoint | null>(null)
  const triggerDelete = useDeleteEndpoint()
  const activeProject = useProjectStore((s) => s.activeProject)
  const endpoints = useEndpointStore((s) => s.endpoints)
  const search = useEndpointStore((s) => s.search)
  const setSearch = useEndpointStore((s) => s.setSearch)
  const [activeTab, setActiveTab] = useState<EndpointType>('mock')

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

  const activeEndpoints = grouped.get(activeTab) ?? []

  return (
    <div className="flex h-full flex-col">
      <div className="px-2 pb-2">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as EndpointType)}
          className="gap-0"
        >
          <TabsList className="w-full">
            {ENDPOINT_TYPES.map((type) => {
              const count = grouped.get(type)?.length ?? 0
              return (
                <TabsTrigger key={type} value={type} className="text-xs">
                  {TAB_LABELS[type]}
                  {count > 0 && (
                    <span className="ml-1 rounded-full bg-foreground/10 px-1.5 text-[12px] font-medium text-foreground/70">
                      {count}
                    </span>
                  )}
                </TabsTrigger>
              )
            })}
          </TabsList>
        </Tabs>
      </div>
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
          onClick={() => setCreateDialogOpen(true)}
          disabled={!activeProject}
          aria-label="Create endpoint"
        >
          <Plus size={16} />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto px-1">
        {activeEndpoints.length > 0 ? (
          <EndpointGroup endpoints={activeEndpoints} onDelete={(ep) => triggerDelete(ep, setDeleteTarget)} />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <p className="text-sm text-text-2">
              No {TAB_LABELS[activeTab].toLowerCase()} endpoints
            </p>
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => setCreateDialogOpen(true)}
              disabled={!activeProject}
            >
              <Plus size={14} className="mr-1" />
              Create {TAB_LABELS[activeTab].toLowerCase()}
            </Button>
          </div>
        )}
      </div>
      <CreateEndpointDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        defaultType={activeTab}
      />
      <DeleteEndpointDialog
        endpoint={deleteTarget}
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
      />
    </div>
  )
}
