import { useState, useEffect, useRef, useCallback } from 'react'
import { Check, Copy, Trash2, Globe, Folder } from 'lucide-react'
import { useEnvironmentStore } from '@/shared/stores/environmentStore'
import { useProjectStore } from '@/shared/stores'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import { Button } from '@/shared/components/ui/button'
import { EnvironmentEditor } from './EnvironmentEditor'

export function EnvironmentDetailView() {
  const selectedId = useEnvironmentStore((s) => s.selectedEnvironmentId)
  const environment = useEnvironmentStore((s) =>
    s.environments.find((e) => e.id === s.selectedEnvironmentId)
  )

  if (!selectedId || !environment) {
    return <DetailEmptyState message="Select an environment to edit variables" />
  }

  return (
    <div className="flex h-full flex-col">
      <EnvironmentHeader envId={environment.id} name={environment.name} envProjectId={environment.project_id} />
      <div className="flex-1 min-h-0">
        <EnvironmentEditor environment={environment} />
      </div>
    </div>
  )
}

function EnvironmentHeader({ envId, name, envProjectId }: { envId: string; name: string; envProjectId: string | null }) {
  const update = useEnvironmentStore((s) => s.update)
  const deleteEnv = useEnvironmentStore((s) => s.delete)
  const duplicateEnv = useEnvironmentStore((s) => s.duplicate)
  const selectEnvironment = useEnvironmentStore((s) => s.selectEnvironment)
  const setActive = useEnvironmentStore((s) => s.setActive)
  const activeId = useEnvironmentStore((s) => s.activeEnvironmentId)
  const projectId = useProjectStore((s) => s.activeProject?.id ?? null)

  const isGlobal = envProjectId === null
  const isDefault = activeId === envId
  const [localName, setLocalName] = useState(name)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    setLocalName(name)
  }, [name])

  const saveName = useCallback(
    (value: string) => {
      clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        const trimmed = value.trim()
        if (trimmed && trimmed !== name) {
          update(envId, { name: trimmed })
        }
      }, 500)
    },
    [envId, name, update]
  )

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    setLocalName(e.target.value)
    saveName(e.target.value)
  }

  function handleToggleScope() {
    const newProjectId = isGlobal ? (projectId ?? undefined) : null
    if (newProjectId === undefined) return
    update(envId, { project_id: newProjectId })
  }

  function handleSetDefault() {
    if (!projectId) return
    setActive(projectId, isDefault ? null : envId)
  }

  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2">
      <input
        className="flex-1 bg-transparent text-[13px] font-semibold text-text-0 outline-none placeholder:text-text-2"
        value={localName}
        onChange={handleNameChange}
        placeholder="Environment name"
        spellCheck={false}
      />
      <Button
        variant="ghost"
        size="sm"
        className="h-6 gap-1 text-[13px]"
        onClick={handleToggleScope}
      >
        {isGlobal ? <Globe size={12} aria-hidden="true" /> : <Folder size={12} aria-hidden="true" />}
        {isGlobal ? 'Global' : 'Project'}
      </Button>
      {projectId && (
        <Button
          variant={isDefault ? 'secondary' : 'ghost'}
          size="sm"
          className="h-6 gap-1 text-[13px]"
          onClick={handleSetDefault}
        >
          {isDefault && <Check size={12} aria-hidden="true" />}
          {isDefault ? 'Default' : 'Set as Default'}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-xs"
        className="text-text-2 hover:text-accent"
        onClick={() => {
          duplicateEnv(envId, `${name} (Copy)`).then((env) => selectEnvironment(env.id)).catch(console.error)
        }}
        aria-label="Duplicate environment"
      >
        <Copy size={14} aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        className="text-text-2 hover:text-red"
        onClick={() => deleteEnv(envId)}
        aria-label="Delete environment"
      >
        <Trash2 size={14} aria-hidden="true" />
      </Button>
    </div>
  )
}
