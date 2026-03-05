import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Switch } from '@/shared/components/ui/switch'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { useEndpointStore } from '@/shared/stores'
import { MonacoBodyEditor } from './MonacoBodyEditor'
import { TestEndpointButton } from './TestEndpointButton'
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

  const update = useCallback((patch: Partial<WebhookConfig>) => {
    setLocal((prev) => {
      const updated = { ...prev, ...patch }
      setDirty(true)
      save(updated)
      return updated
    })
  }, [save])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {dirty && (
        <div className="flex shrink-0 items-center px-4 pt-2">
          <span className="ml-auto text-[10px] text-yellow-500">Unsaved</span>
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 p-4">
          <div className="space-y-2">
            <Label className="text-[11px]">Forward To (optional)</Label>
            <Input
              value={local.forward_to ?? ''}
              onChange={(e) => update({ forward_to: e.target.value || null })}
              placeholder="https://your-service.com/webhook"
            />
          </div>

          <div className="space-y-3">
            <Label className="text-[11px]">Options</Label>
            <div className="flex items-center gap-2">
              <Switch
                id="forward-headers"
                checked={local.forward_headers}
                onCheckedChange={(checked) => update({ forward_headers: checked })}
              />
              <Label htmlFor="forward-headers" className="text-[11px]">Forward Headers</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="auto-respond"
                checked={local.auto_respond}
                onCheckedChange={(checked) => update({ auto_respond: checked })}
              />
              <Label htmlFor="auto-respond" className="text-[11px]">Auto-Respond (200 OK)</Label>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[11px]">Custom Response Body (optional)</Label>
            <MonacoBodyEditor
              value={local.response_body ?? ''}
              onChange={(v) => update({ response_body: v || null })}
              height="200px"
            />
          </div>
        </div>
      </ScrollArea>
      <div className="shrink-0 border-t border-border px-4 py-2">
        <TestEndpointButton endpoint={endpoint} />
      </div>
    </div>
  )
}
