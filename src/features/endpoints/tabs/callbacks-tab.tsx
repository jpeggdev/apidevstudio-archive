import { useState } from 'react'
import { Plus, Trash2, ChevronDown, ChevronRight } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Button } from '@/shared/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { HeadersEditor } from '../HeadersEditor'
import { MonacoBodyEditor } from '../MonacoBodyEditor'
import type { Callback } from '@/shared/types'

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const

const DEFAULT_CALLBACK: Callback = {
  delay_ms: 0,
  url: '',
  method: 'GET',
  headers: {},
  body: '',
}

interface CallbacksTabProps {
  callbacks: Callback[]
  onChange: (callbacks: Callback[]) => void
}

export function CallbacksTab({ callbacks, onChange }: CallbacksTabProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null)

  const add = () => {
    onChange([...callbacks, { ...DEFAULT_CALLBACK }])
    setExpandedIndex(callbacks.length)
  }

  const remove = (index: number) => {
    onChange(callbacks.filter((_, i) => i !== index))
    if (expandedIndex === index) setExpandedIndex(null)
    else if (expandedIndex !== null && expandedIndex > index) setExpandedIndex(expandedIndex - 1)
  }

  const updateAt = (index: number, patch: Partial<Callback>) => {
    onChange(callbacks.map((cb, i) => (i === index ? { ...cb, ...patch } : cb)))
  }

  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-medium text-text-0">
          {callbacks.length} callback{callbacks.length !== 1 ? 's' : ''}
        </span>
        <Button variant="ghost" size="sm" className="h-7 text-[13px] text-text-2" onClick={add}>
          <Plus size={14} className="mr-1" />
          Add
        </Button>
      </div>

      {callbacks.length === 0 && (
        <p className="py-8 text-center text-[12px] text-text-2">
          No callbacks configured. Callbacks fire HTTP requests after a response is sent.
        </p>
      )}

      <div className="space-y-1">
        {callbacks.map((cb, i) => (
          <div key={i} className="rounded border border-border">
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
              onClick={() => setExpandedIndex(expandedIndex === i ? null : i)}
            >
              {expandedIndex === i ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span className="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-accent">
                {cb.method}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-text-1">
                {cb.url || '(no URL)'}
              </span>
              <span className="shrink-0 text-[12px] text-text-2">
                {cb.delay_ms > 0 ? `${cb.delay_ms}ms` : 'immediate'}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0 text-text-3 hover:text-red-500"
                onClick={(e) => { e.stopPropagation(); remove(i) }}
                aria-label="Remove callback"
              >
                <Trash2 size={12} />
              </Button>
            </button>

            {expandedIndex === i && (
              <div className="space-y-3 border-t border-border px-3 py-3">
                <div className="flex gap-3">
                  <div className="w-24 space-y-1">
                    <Label className="text-[12px]">Method</Label>
                    <Select value={cb.method} onValueChange={(v) => updateAt(i, { method: v })}>
                      <SelectTrigger className="h-7 text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {METHODS.map((m) => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex-1 space-y-1">
                    <Label className="text-[12px]">URL</Label>
                    <Input
                      className="h-7 text-[13px]"
                      value={cb.url}
                      onChange={(e) => updateAt(i, { url: e.target.value })}
                      placeholder="https://example.com/webhook"
                    />
                  </div>
                  <div className="w-20 space-y-1">
                    <Label className="text-[12px]">Delay (ms)</Label>
                    <Input
                      className="h-7 text-[13px]"
                      type="number"
                      min={0}
                      value={cb.delay_ms}
                      onChange={(e) => updateAt(i, { delay_ms: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[12px]">Headers</Label>
                  <HeadersEditor
                    headers={cb.headers}
                    onChange={(headers) => updateAt(i, { headers })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[12px]">Body</Label>
                  <MonacoBodyEditor
                    value={cb.body}
                    onChange={(body) => updateAt(i, { body })}
                    height="120px"
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
