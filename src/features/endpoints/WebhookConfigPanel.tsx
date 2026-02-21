import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { useEndpointStore } from '@/shared/stores'
import { MonacoBodyEditor } from './MonacoBodyEditor'
import type { Endpoint, WebhookConfig } from '@/shared/types'

export function WebhookConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  const updateEndpoint = useEndpointStore((s) => s.updateEndpoint)
  const config = endpoint.config as WebhookConfig

  const [local, setLocal] = useState(config)
  const [dirty, setDirty] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setLocal(endpoint.config as WebhookConfig)
    setDirty(false)
  }, [endpoint.id, endpoint.config])

  const save = useCallback(
    (updated: WebhookConfig) => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        updateEndpoint(endpoint.id, { config: updated })
        setDirty(false)
      }, 1000)
    },
    [endpoint.id, updateEndpoint]
  )

  const update = (patch: Partial<WebhookConfig>) => {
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
        <div className="space-y-2">
          <Label>Forward To (optional)</Label>
          <Input
            value={local.forward_to ?? ''}
            onChange={(e) => update({ forward_to: e.target.value || null })}
            placeholder="https://your-service.com/webhook"
          />
        </div>

        <div className="flex gap-4">
          <ToggleRow
            label="Forward Headers"
            checked={local.forward_headers}
            onChange={(v) => update({ forward_headers: v })}
          />
          <ToggleRow
            label="Auto-Respond (200 OK)"
            checked={local.auto_respond}
            onChange={(v) => update({ auto_respond: v })}
          />
        </div>

        <div className="space-y-2">
          <Label>Custom Response Body (optional)</Label>
          <MonacoBodyEditor
            value={local.response_body ?? ''}
            onChange={(v) => update({ response_body: v || null })}
            height="200px"
          />
        </div>
      </div>
    </div>
  )
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        className={`h-4 w-8 rounded-full transition-colors ${
          checked ? 'bg-accent' : 'bg-zinc-400'
        }`}
        onClick={() => onChange(!checked)}
        aria-label={`Toggle ${label}`}
      >
        <span
          className={`block h-3 w-3 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
      <span className="text-xs text-text-2">{label}</span>
    </div>
  )
}
