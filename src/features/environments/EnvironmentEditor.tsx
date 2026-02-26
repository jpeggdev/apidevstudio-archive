import { useState, useCallback, useRef, useEffect } from 'react'
import { Plus, Trash2, Eye, EyeOff } from 'lucide-react'
import { useEnvironmentStore } from '@/shared/stores/environmentStore'
import type { Environment, EnvironmentVariable } from '@/shared/types'

interface EnvironmentEditorProps {
  environment: Environment
}

export function EnvironmentEditor({ environment }: EnvironmentEditorProps) {
  const update = useEnvironmentStore((s) => s.update)
  const [variables, setVariables] = useState<EnvironmentVariable[]>(environment.variables)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    setVariables(environment.variables)
  }, [environment.id, environment.variables])

  const save = useCallback((vars: EnvironmentVariable[]) => {
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      update(environment.id, { variables: vars })
    }, 500)
  }, [environment.id, update])

  function updateVar(index: number, patch: Partial<EnvironmentVariable>) {
    const next = variables.map((v, i) => (i === index ? { ...v, ...patch } : v))
    setVariables(next)
    save(next)
  }

  function addVar() {
    const next = [...variables, { key: '', value: '', is_secret: false, enabled: true }]
    setVariables(next)
  }

  function removeVar(index: number) {
    const next = variables.filter((_, i) => i !== index)
    setVariables(next)
    save(next)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <h2 className="text-[13px] font-semibold text-text-0">{environment.name}</h2>
        <span className="text-[11px] text-text-2">
          {environment.project_id ? 'Project' : 'Global'}
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b border-border text-left text-[11px] text-text-2">
              <th className="w-[30%] px-4 py-1.5 font-medium">Key</th>
              <th className="w-[50%] px-2 py-1.5 font-medium">Value</th>
              <th className="w-[10%] px-2 py-1.5 text-center font-medium">Secret</th>
              <th className="w-[10%] px-2 py-1.5 text-center font-medium">On</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {variables.map((v, i) => (
              <VariableRow
                key={i}
                variable={v}
                onChange={(patch) => updateVar(i, patch)}
                onRemove={() => removeVar(i)}
              />
            ))}
          </tbody>
        </table>

        {variables.length === 0 && (
          <div className="px-4 py-6 text-center text-[12px] text-text-2">
            No variables. Click + to add one.
          </div>
        )}
      </div>

      <div className="border-t border-border px-4 py-2">
        <button
          onClick={addVar}
          className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-accent hover:bg-accent/10"
        >
          <Plus size={12} />
          Add Variable
        </button>
      </div>
    </div>
  )
}

function VariableRow({
  variable,
  onChange,
  onRemove,
}: {
  variable: EnvironmentVariable
  onChange: (patch: Partial<EnvironmentVariable>) => void
  onRemove: () => void
}) {
  const [showValue, setShowValue] = useState(!variable.is_secret)

  return (
    <tr className="group border-b border-border">
      <td className="px-4 py-1">
        <input
          type="text"
          value={variable.key}
          onChange={(e) => onChange({ key: e.target.value })}
          placeholder="KEY"
          className="w-full bg-transparent font-mono text-text-0 placeholder:text-text-2 focus:outline-none"
          spellCheck={false}
        />
      </td>
      <td className="px-2 py-1">
        <div className="flex items-center gap-1">
          <input
            type={showValue ? 'text' : 'password'}
            value={variable.value}
            onChange={(e) => onChange({ value: e.target.value })}
            placeholder="value"
            className="flex-1 bg-transparent font-mono text-text-0 placeholder:text-text-2 focus:outline-none"
            spellCheck={false}
          />
          {variable.is_secret && (
            <button
              onClick={() => setShowValue(!showValue)}
              className="text-text-2 hover:text-text-1"
              aria-label={showValue ? 'Hide value' : 'Show value'}
            >
              {showValue ? <EyeOff size={12} /> : <Eye size={12} />}
            </button>
          )}
        </div>
      </td>
      <td className="px-2 py-1 text-center">
        <input
          type="checkbox"
          checked={variable.is_secret}
          onChange={(e) => {
            onChange({ is_secret: e.target.checked })
            if (e.target.checked) setShowValue(false)
          }}
          className="accent-accent"
        />
      </td>
      <td className="px-2 py-1 text-center">
        <input
          type="checkbox"
          checked={variable.enabled}
          onChange={(e) => onChange({ enabled: e.target.checked })}
          className="accent-accent"
        />
      </td>
      <td className="px-1 py-1">
        <button
          onClick={onRemove}
          className="flex h-5 w-5 items-center justify-center rounded text-transparent group-hover:text-text-2 hover:!text-red"
          aria-label="Remove variable"
        >
          <Trash2 size={12} />
        </button>
      </td>
    </tr>
  )
}
