import { useState, useCallback } from 'react'
import { Plus, Workflow, Pencil, Copy, Trash2 } from 'lucide-react'
import { useFlowStore } from '@/shared/stores/flowStore'
import { useProjectStore } from '@/shared/stores'
import { ListPanel, type ListPanelGroup } from '@/shared/components/ListPanel'
import { Button } from '@/shared/components/ui/button'
import { Switch } from '@/shared/components/ui/switch'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/components/ui/tooltip'
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from '@/shared/components/ui/context-menu'
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from '@/shared/components/ui/empty'
import type { Flow } from '@/shared/types'

export function FlowListView() {
  const flows = useFlowStore((s) => s.flows)
  const activeFlowId = useFlowStore((s) => s.activeFlowId)
  const setActive = useFlowStore((s) => s.setActive)
  const createFlow = useFlowStore((s) => s.create)
  const updateFlow = useFlowStore((s) => s.update)
  const deleteFlow = useFlowStore((s) => s.delete)
  const toggleEnabled = useFlowStore((s) => s.toggleEnabled)
  const activeProject = useProjectStore((s) => s.activeProject)
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  function uniqueName(base: string): string {
    const names = new Set(flows.map((f) => f.name))
    if (!names.has(base)) return base
    let i = 2
    while (names.has(`${base} ${i}`)) i++
    return `${base} ${i}`
  }

  const handleCreate = useCallback(async () => {
    if (creating || !activeProject) return
    setCreating(true)
    try {
      const name = uniqueName('New Flow')
      const flow = await createFlow({
        name,
        project_id: activeProject.id,
        description: '',
        nodes: [],
        edges: [],
      })
      setActive(flow.id)
    } finally {
      setCreating(false)
    }
  }, [creating, activeProject, flows, createFlow, setActive])

  const handleDuplicate = useCallback(async (flow: Flow) => {
    if (!activeProject) return
    const name = uniqueName(`${flow.name} (copy)`)
    const dup = await createFlow({
      name,
      project_id: activeProject.id,
      description: flow.description,
      nodes: flow.nodes,
      edges: flow.edges,
    })
    setActive(dup.id)
  }, [activeProject, flows, createFlow, setActive])

  const handleDelete = useCallback(async (id: string) => {
    await deleteFlow(id)
  }, [deleteFlow])

  const startEditing = useCallback((flow: Flow) => {
    setEditingId(flow.id)
    setEditName(flow.name)
  }, [])

  const commitEdit = useCallback(async () => {
    if (editingId && editName.trim()) {
      await updateFlow(editingId, { name: editName.trim() })
    }
    setEditingId(null)
  }, [editingId, editName, updateFlow])

  const groups: ListPanelGroup<Flow>[] = [
    { key: 'flows', label: 'Flows', icon: <Workflow size={12} />, items: flows },
  ]

  return (
    <ListPanel<Flow>
      groups={groups}
      selectedId={activeFlowId}
      onSelect={(flow) => setActive(flow.id)}
      getItemId={(flow) => flow.id}
      renderItem={(flow) => (
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div className="flex w-full items-center gap-2 min-w-0">
              {editingId === flow.id ? (
                <input
                  className="flex-1 min-w-0 rounded bg-bg-base px-1 py-0.5 text-[12px] text-text-0 outline-none ring-1 ring-accent"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit()
                    if (e.key === 'Escape') setEditingId(null)
                  }}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              ) : (
                <span className="truncate flex-1 min-w-0">{flow.name}</span>
              )}
              <span className="shrink-0 text-[11px] text-text-2">
                {flow.nodes.length} {flow.nodes.length === 1 ? 'node' : 'nodes'}
              </span>
              <Switch
                checked={flow.enabled}
                onCheckedChange={() => toggleEnabled(flow.id)}
                onClick={(e) => e.stopPropagation()}
                className="shrink-0 scale-75"
                aria-label={flow.enabled ? 'Disable flow' : 'Enable flow'}
              />
            </div>
          </ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem onClick={() => startEditing(flow)}>
              <Pencil size={12} className="mr-2" />
              Edit Name
            </ContextMenuItem>
            <ContextMenuItem onClick={() => handleDuplicate(flow)}>
              <Copy size={12} className="mr-2" />
              Duplicate
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() => handleDelete(flow.id)}
              className="text-red-400 focus:text-red-400"
            >
              <Trash2 size={12} className="mr-2" />
              Delete
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      )}
      toolbar={
        <div className="flex w-full justify-end">
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={handleCreate}
                disabled={creating || !activeProject}
                aria-label="New flow"
              >
                <Plus size={14} aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>New flow</TooltipContent>
          </Tooltip>
        </div>
      }
      emptyState={
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Workflow aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No flows</EmptyTitle>
            <EmptyDescription>
              Flows let you chain triggers, actions, branches, and responses into automated request pipelines.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="sm" onClick={handleCreate} disabled={!activeProject}>
              <Plus size={14} aria-hidden="true" />
              Create New Flow
            </Button>
          </EmptyContent>
        </Empty>
      }
    />
  )
}
