import { useState, useMemo } from 'react'
import { Globe, Folder, Plus, Layers } from 'lucide-react'
import { useEnvironmentStore } from '@/shared/stores/environmentStore'
import { useProjectStore } from '@/shared/stores'
import { ListPanel, type ListPanelGroup } from '@/shared/components/ListPanel'
import { Button } from '@/shared/components/ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/components/ui/tooltip'
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from '@/shared/components/ui/empty'
import type { Environment } from '@/shared/types'

export function EnvironmentListView() {
  const environments = useEnvironmentStore((s) => s.environments)
  const selectedId = useEnvironmentStore((s) => s.selectedEnvironmentId)
  const activeId = useEnvironmentStore((s) => s.activeEnvironmentId)
  const selectEnvironment = useEnvironmentStore((s) => s.selectEnvironment)
  const createEnv = useEnvironmentStore((s) => s.create)
  const activeProject = useProjectStore((s) => s.activeProject)
  const [creating, setCreating] = useState(false)

  const globalEnvs = useMemo(() => environments.filter((e) => e.project_id === null), [environments])
  const projectEnvs = useMemo(() => environments.filter((e) => e.project_id !== null), [environments])

  const groups: ListPanelGroup<Environment>[] = [
    { key: 'global', label: 'Global', icon: <Globe size={12} />, items: globalEnvs },
    { key: 'project', label: 'Project', icon: <Folder size={12} />, items: projectEnvs },
  ]

  function uniqueName(base: string, projectId: string | null): string {
    const scopeEnvs = environments.filter((e) => e.project_id === projectId)
    const names = new Set(scopeEnvs.map((e) => e.name))
    if (!names.has(base)) return base
    let i = 2
    while (names.has(`${base} ${i}`)) i++
    return `${base} ${i}`
  }

  async function handleCreate() {
    if (creating) return
    setCreating(true)
    try {
      const projectId = activeProject?.id ?? null
      const name = uniqueName('New Environment', projectId)
      const env = await createEnv({
        name,
        project_id: projectId,
        variables: [],
      })
      selectEnvironment(env.id)
    } finally {
      setCreating(false)
    }
  }

  return (
    <ListPanel<Environment>
      groups={groups}
      selectedId={selectedId}
      onSelect={(env) => selectEnvironment(env.id)}
      getItemId={(env) => env.id}
      renderItem={(env) => (
        <>
          <span
            className={`mr-2 h-2 w-2 shrink-0 rounded-full border ${
              env.id === activeId ? 'border-accent bg-accent' : 'border-text-2'
            }`}
          />
          <span className="truncate">{env.name}</span>
          <span className="ml-auto text-[10px] text-text-2">{env.variables.length} vars</span>
        </>
      )}
      toolbar={
        <div className="flex w-full justify-end">
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={handleCreate}
                aria-label="New environment"
              >
                <Plus size={14} aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>New environment</TooltipContent>
          </Tooltip>
        </div>
      }
      emptyState={
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Layers aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No environments</EmptyTitle>
            <EmptyDescription>
              Environments let you define variables like API keys and base URLs that can be swapped per context.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="sm" onClick={handleCreate}>
              <Plus size={14} aria-hidden="true" />
              Create New Environment
            </Button>
          </EmptyContent>
        </Empty>
      }
    />
  )
}
