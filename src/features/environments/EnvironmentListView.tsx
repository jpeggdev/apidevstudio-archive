import { Globe, Folder, Plus } from 'lucide-react'
import { useEnvironmentStore } from '@/shared/stores/environmentStore'
import { useProjectStore } from '@/shared/stores'
import { ListPanel, type ListPanelGroup } from '@/shared/components/ListPanel'
import { Button } from '@/shared/components/ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/components/ui/tooltip'
import type { Environment } from '@/shared/types'

export function EnvironmentListView() {
  const environments = useEnvironmentStore((s) => s.environments)
  const selectedId = useEnvironmentStore((s) => s.selectedEnvironmentId)
  const activeId = useEnvironmentStore((s) => s.activeEnvironmentId)
  const selectEnvironment = useEnvironmentStore((s) => s.selectEnvironment)
  const createEnv = useEnvironmentStore((s) => s.create)
  const activeProject = useProjectStore((s) => s.activeProject)

  const globalEnvs = environments.filter((e) => e.project_id === null)
  const projectEnvs = environments.filter((e) => e.project_id !== null)

  const groups: ListPanelGroup<Environment>[] = [
    { key: 'global', label: 'Global', icon: <Globe size={12} />, items: globalEnvs },
    { key: 'project', label: 'Project', icon: <Folder size={12} />, items: projectEnvs },
  ]

  async function handleCreate() {
    const env = await createEnv({
      name: 'New Environment',
      project_id: activeProject?.id ?? null,
      variables: [],
    })
    selectEnvironment(env.id)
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
                <Plus size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>New environment</TooltipContent>
          </Tooltip>
        </div>
      }
      emptyState="No environments yet"
    />
  )
}
