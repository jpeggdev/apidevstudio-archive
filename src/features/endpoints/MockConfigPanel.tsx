import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Switch } from '@/shared/components/ui/switch'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/components/ui/tabs'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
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
import { TestEndpointButton } from './TestEndpointButton'
import { CallbacksTab } from './tabs/callbacks-tab'
import { VariationsTab } from './tabs/variations-tab'
import type { Endpoint, MockConfig, ResponseType } from '@/shared/types'

type MockTab = 'config' | 'variations' | 'callbacks'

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
  const [activeTab, setActiveTab] = useState<MockTab>('config')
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

  const update = useCallback((patch: Partial<MockConfig>) => {
    setLocal((prev) => {
      const updated = { ...prev, ...patch }
      setDirty(true)
      save(updated)
      return updated
    })
  }, [save])

  return (
    <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as MockTab)} className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3">
        <TabsList variant="line" className="h-8 gap-0">
          <TabsTrigger value="config" className="h-7 px-3 text-[13px]">Config</TabsTrigger>
          <TabsTrigger value="variations" className="h-7 px-3 text-[13px]">
            Variations{local.variations.length > 0 ? ` (${local.variations.length})` : ''}
          </TabsTrigger>
          <TabsTrigger value="callbacks" className="h-7 px-3 text-[13px]">
            Callbacks{local.callbacks.length > 0 ? ` (${local.callbacks.length})` : ''}
          </TabsTrigger>
        </TabsList>
        {dirty && <span className="ml-auto text-[12px] text-yellow-500">Unsaved</span>}
      </div>
      <div className="border-b border-border" />
      <ScrollArea className="min-h-0 flex-1">
        <TabsContent value="config" className="mt-0">
          <ConfigTab local={local} update={update} />
        </TabsContent>
        <TabsContent value="variations" className="mt-0">
          <VariationsTab
            variations={local.variations}
            responseType={local.response_type}
            onChange={(variations) => update({ variations })}
          />
        </TabsContent>
        <TabsContent value="callbacks" className="mt-0">
          <CallbacksTab
            callbacks={local.callbacks}
            onChange={(callbacks) => update({ callbacks })}
          />
        </TabsContent>
      </ScrollArea>
      <div className="shrink-0 border-t border-border px-4 py-2">
        <TestEndpointButton endpoint={endpoint} />
      </div>
    </Tabs>
  )
}

function ConfigTab({ local, update }: { local: MockConfig; update: (patch: Partial<MockConfig>) => void }) {
  return (
    <div className="space-y-4 p-4">
      <div className="flex gap-4">
        <div className="flex-1 space-y-2">
          <Label className="text-[13px]">Response Type</Label>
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
        <div className="w-24 space-y-2">
          <Label className="text-[13px]">Status</Label>
          <Input
            className="h-8 text-sm"
            type="number"
            min={100}
            max={599}
            value={local.status_code}
            onChange={(e) => update({ status_code: Number(e.target.value) })}
          />
        </div>
        <div className="w-24 space-y-2">
          <Label className="text-[13px]">Delay (ms)</Label>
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

      <div className="flex items-center gap-2">
        <Switch
          id="strict-templates"
          checked={local.strict_templates}
          onCheckedChange={(checked) => update({ strict_templates: checked })}
        />
        <Label htmlFor="strict-templates" className="text-[13px]">Strict Templates</Label>
      </div>

      <div className="space-y-2">
        <Label className="text-[13px]">Headers</Label>
        <HeadersEditor
          headers={local.headers}
          onChange={(headers) => update({ headers })}
        />
      </div>

      <div className="space-y-2">
        <Label className="text-[13px]">Response Body</Label>
        <MonacoBodyEditor
          value={local.body}
          onChange={(body) => update({ body })}
          height="250px"
        />
      </div>
    </div>
  )
}
