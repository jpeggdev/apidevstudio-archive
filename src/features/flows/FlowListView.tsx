import { useState, useMemo } from 'react'
import { Plus, Search, Workflow } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { useFlowStore } from '@/shared/stores/flowStore'
import { useProjectStore } from '@/shared/stores'
import { cn } from '@/lib/utils'

export function FlowListView() {
  const flows = useFlowStore((s) => s.flows)
  const activeFlowId = useFlowStore((s) => s.activeFlowId)
  const setActive = useFlowStore((s) => s.setActive)
  const activeProject = useProjectStore((s) => s.activeProject)
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    if (!search) return flows
    const q = search.toLowerCase()
    return flows.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q),
    )
  }, [flows, search])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 px-2 py-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-3" />
          <Input
            className="h-7 pl-7 text-xs"
            placeholder="Search flows..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          disabled={!activeProject}
          aria-label="Create flow"
        >
          <Plus size={16} />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-1">
        {filtered.length > 0 ? (
          filtered.map((flow) => (
            <button
              key={flow.id}
              type="button"
              onClick={() => setActive(flow.id)}
              className={cn(
                'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                'hover:bg-bg-hover',
                activeFlowId === flow.id && 'bg-bg-hover text-text-0',
              )}
            >
              <Workflow size={14} className="shrink-0 text-text-3" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-text-0">
                  {flow.name}
                </div>
                <div className="text-[12px] text-text-3">
                  {flow.nodes.length === 1 ? '1 node' : `${flow.nodes.length} nodes`}
                  {!flow.enabled && ' · disabled'}
                </div>
              </div>
            </button>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <p className="text-sm text-text-2">
              {search ? 'No matching flows' : 'No flows yet'}
            </p>
            {!search && (
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                disabled={!activeProject}
              >
                <Plus size={14} className="mr-1" />
                Create flow
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
