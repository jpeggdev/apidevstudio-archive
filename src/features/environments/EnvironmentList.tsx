import { Plus, Globe, Folder } from 'lucide-react'
import { useEnvironmentStore } from '@/shared/stores/environmentStore'
import { useProjectStore } from '@/shared/stores'
import type { Environment } from '@/shared/types'

interface EnvironmentListProps {
  onSelect: (env: Environment) => void
  onCreate: () => void
}

export function EnvironmentList({ onSelect, onCreate }: EnvironmentListProps) {
  const environments = useEnvironmentStore((s) => s.environments)
  const activeId = useEnvironmentStore((s) => s.activeEnvironmentId)
  const setActive = useEnvironmentStore((s) => s.setActive)
  const activeProject = useProjectStore((s) => s.activeProject)

  const globalEnvs = environments.filter((e) => e.project_id === null)
  const projectEnvs = environments.filter((e) => e.project_id !== null)

  function handleClick(env: Environment) {
    if (activeProject) {
      setActive(activeProject.id, env.id)
    }
    onSelect(env)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-2">Environments</span>
        <button
          onClick={onCreate}
          className="flex h-5 w-5 items-center justify-center rounded text-text-2 hover:bg-bg-hover hover:text-accent"
          aria-label="New environment"
        >
          <Plus size={14} />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-1">
        {globalEnvs.length > 0 && (
          <Section
            label="Global"
            icon={<Globe size={12} />}
            items={globalEnvs}
            activeId={activeId}
            onSelect={handleClick}
          />
        )}
        {projectEnvs.length > 0 && (
          <Section
            label="Project"
            icon={<Folder size={12} />}
            items={projectEnvs}
            activeId={activeId}
            onSelect={handleClick}
          />
        )}
        {environments.length === 0 && (
          <div className="px-3 py-6 text-center text-[12px] text-text-2">
            No environments yet
          </div>
        )}
      </div>
    </div>
  )
}

function Section({
  label,
  icon,
  items,
  activeId,
  onSelect,
}: {
  label: string
  icon: React.ReactNode
  items: Environment[]
  activeId: string | null
  onSelect: (env: Environment) => void
}) {
  return (
    <div className="mb-2">
      <div className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-2">
        {icon}
        {label}
      </div>
      {items.map((env) => (
        <button
          key={env.id}
          onClick={() => onSelect(env)}
          className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] ${
            env.id === activeId
              ? 'bg-accent/10 text-accent'
              : 'text-text-1 hover:bg-bg-hover'
          }`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full border ${
              env.id === activeId ? 'border-accent bg-accent' : 'border-text-2'
            }`}
          />
          <span className="truncate">{env.name}</span>
          <span className="ml-auto text-[10px] text-text-2">{env.variables.length} vars</span>
        </button>
      ))}
    </div>
  )
}
