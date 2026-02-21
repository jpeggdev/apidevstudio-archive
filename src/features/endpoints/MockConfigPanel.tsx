import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Badge } from '@/shared/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { useEndpointStore } from '@/shared/stores'
import { HeadersEditor } from './HeadersEditor'
import { MonacoBodyEditor } from './MonacoBodyEditor'
import type { Endpoint, MockConfig, ResponseType } from '@/shared/types'

const RESPONSE_TYPES: { value: ResponseType; label: string }[] = [
  { value: 'static', label: 'Static' },
  { value: 'sequential', label: 'Sequential' },
  { value: 'random', label: 'Random' },
  { value: 'conditional', label: 'Conditional' },
]

export function MockConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  const updateEndpoint = useEndpointStore((s) => s.updateEndpoint)
  const config = endpoint.config as MockConfig

  const [local, setLocal] = useState(config)
  const [dirty, setDirty] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setLocal(endpoint.config as MockConfig)
    setDirty(false)
  }, [endpoint.id, endpoint.config])

  const save = useCallback(
    (updated: MockConfig) => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        updateEndpoint(endpoint.id, { config: updated })
        setDirty(false)
      }, 1000)
    },
    [endpoint.id, updateEndpoint]
  )

  const update = (patch: Partial<MockConfig>) => {
    const updated = { ...local, ...patch }
    setLocal(updated)
    setDirty(true)
    save(updated)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{endpoint.name}</span>
          <span className="text-xs text-text-3">{endpoint.method} {endpoint.path}</span>
        </div>
        {dirty && <span className="text-xs text-yellow-500">Unsaved</span>}
      </div>

      <div className="space-y-4 p-4">
        <div className="flex gap-4">
          <div className="space-y-2 flex-1">
            <Label>Response Type</Label>
            <Select
              value={local.response_type}
              onValueChange={(v) => update({ response_type: v as ResponseType })}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RESPONSE_TYPES.map((rt) => (
                  <SelectItem key={rt.value} value={rt.value}>{rt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 w-24">
            <Label>Status</Label>
            <Input
              className="h-8 text-sm"
              type="number"
              min={100}
              max={599}
              value={local.status_code}
              onChange={(e) => update({ status_code: Number(e.target.value) })}
            />
          </div>
          <div className="space-y-2 w-24">
            <Label>Delay (ms)</Label>
            <Input
              className="h-8 text-sm"
              type="number"
              min={0}
              value={local.delay ?? ''}
              onChange={(e) =>
                update({ delay: e.target.value ? Number(e.target.value) : null })
              }
              placeholder="None"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Label>Strict Templates</Label>
            <button
              className={`h-4 w-8 rounded-full transition-colors ${
                local.strict_templates ? 'bg-accent' : 'bg-zinc-400'
              }`}
              onClick={() => update({ strict_templates: !local.strict_templates })}
              aria-label="Toggle strict templates"
            >
              <span
                className={`block h-3 w-3 rounded-full bg-white shadow transition-transform ${
                  local.strict_templates ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Headers</Label>
          <HeadersEditor
            headers={local.headers}
            onChange={(headers) => update({ headers })}
          />
        </div>

        <div className="space-y-2">
          <Label>Response Body</Label>
          <MonacoBodyEditor
            value={local.body}
            onChange={(body) => update({ body })}
            height="250px"
          />
        </div>

        <div className="flex gap-4">
          <div className="space-y-1">
            <Label>Variations</Label>
            <Badge variant="secondary">{local.variations.length}</Badge>
          </div>
          <div className="space-y-1">
            <Label>Callbacks</Label>
            <Badge variant="secondary">{local.callbacks.length}</Badge>
          </div>
        </div>
      </div>
    </div>
  )
}
