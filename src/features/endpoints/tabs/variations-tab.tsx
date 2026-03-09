import { useState } from 'react'
import { Plus, Trash2, ChevronDown, ChevronRight } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Button } from '@/shared/components/ui/button'
import { HeadersEditor } from '../HeadersEditor'
import { MonacoBodyEditor } from '../MonacoBodyEditor'
import { CallbacksTab } from './callbacks-tab'
import type { ResponseVariation, ResponseType, Callback } from '@/shared/types'

function generateId(): string {
  return crypto.randomUUID()
}

const DEFAULT_VARIATION: Omit<ResponseVariation, 'id'> = {
  status_code: 200,
  headers: {},
  body: '',
  delay: null,
  weight: null,
  condition: null,
  callbacks: [],
}

interface VariationsTabProps {
  variations: ResponseVariation[]
  responseType: ResponseType
  onChange: (variations: ResponseVariation[]) => void
}

export function VariationsTab({ variations, responseType, onChange }: VariationsTabProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null)

  const add = () => {
    const newVar: ResponseVariation = { ...DEFAULT_VARIATION, id: generateId(), callbacks: [] }
    onChange([...variations, newVar])
    setExpandedIndex(variations.length)
  }

  const remove = (index: number) => {
    onChange(variations.filter((_, i) => i !== index))
    if (expandedIndex === index) setExpandedIndex(null)
    else if (expandedIndex !== null && expandedIndex > index) setExpandedIndex(expandedIndex - 1)
  }

  const updateAt = (index: number, patch: Partial<ResponseVariation>) => {
    onChange(variations.map((v, i) => (i === index ? { ...v, ...patch } : v)))
  }

  const showWeight = responseType === 'random'
  const showCondition = responseType === 'conditional'

  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-medium text-text-0">
          {variations.length} variation{variations.length !== 1 ? 's' : ''}
        </span>
        <Button variant="ghost" size="sm" className="h-7 text-[13px] text-text-2" onClick={add}>
          <Plus size={14} className="mr-1" />
          Add
        </Button>
      </div>

      {variations.length === 0 && (
        <p className="py-8 text-center text-[12px] text-text-2">
          No variations configured. Add variations for {responseType} response selection.
        </p>
      )}

      <div className="space-y-1">
        {variations.map((v, i) => (
          <div key={v.id} className="rounded border border-border">
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
              onClick={() => setExpandedIndex(expandedIndex === i ? null : i)}
            >
              {expandedIndex === i ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span className="rounded bg-green/15 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-green">
                {v.status_code}
              </span>
              {showWeight && v.weight !== null && (
                <span className="text-[12px] text-text-2">w:{v.weight}</span>
              )}
              {showCondition && v.condition && (
                <span className="min-w-0 flex-1 truncate text-[12px] text-text-2">
                  if: {v.condition}
                </span>
              )}
              <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-text-2">
                {v.body ? v.body.slice(0, 60) : '(empty body)'}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0 text-text-3 hover:text-red-500"
                onClick={(e) => { e.stopPropagation(); remove(i) }}
                aria-label="Remove variation"
              >
                <Trash2 size={12} />
              </Button>
            </button>

            {expandedIndex === i && (
              <div className="space-y-3 border-t border-border px-3 py-3">
                <div className="flex gap-3">
                  <div className="w-24 space-y-1">
                    <Label className="text-[12px]">Status</Label>
                    <Input
                      className="h-7 text-[13px]"
                      type="number"
                      min={100}
                      max={599}
                      value={v.status_code}
                      onChange={(e) => updateAt(i, { status_code: Number(e.target.value) })}
                    />
                  </div>
                  <div className="w-24 space-y-1">
                    <Label className="text-[12px]">Delay (ms)</Label>
                    <Input
                      className="h-7 text-[13px]"
                      type="number"
                      min={0}
                      value={v.delay ?? ''}
                      onChange={(e) => updateAt(i, { delay: e.target.value ? Number(e.target.value) : null })}
                      placeholder="None"
                    />
                  </div>
                  {showWeight && (
                    <div className="w-24 space-y-1">
                      <Label className="text-[12px]">Weight</Label>
                      <Input
                        className="h-7 text-[13px]"
                        type="number"
                        min={0}
                        value={v.weight ?? ''}
                        onChange={(e) => updateAt(i, { weight: e.target.value ? Number(e.target.value) : null })}
                        placeholder="1"
                      />
                    </div>
                  )}
                </div>
                {showCondition && (
                  <div className="space-y-1">
                    <Label className="text-[12px]">Condition</Label>
                    <Input
                      className="h-7 text-[13px]"
                      value={v.condition ?? ''}
                      onChange={(e) => updateAt(i, { condition: e.target.value || null })}
                      placeholder='e.g. req.headers["x-variant"] == "a"'
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-[12px]">Headers</Label>
                  <HeadersEditor
                    headers={v.headers}
                    onChange={(headers) => updateAt(i, { headers })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[12px]">Body</Label>
                  <MonacoBodyEditor
                    value={v.body}
                    onChange={(body) => updateAt(i, { body })}
                    height="150px"
                  />
                </div>
                {v.callbacks.length > 0 || expandedIndex === i ? (
                  <div className="space-y-1">
                    <Label className="text-[12px]">Variation Callbacks</Label>
                    <div className="rounded border border-border bg-bg-surface">
                      <CallbacksTab
                        callbacks={v.callbacks}
                        onChange={(callbacks: Callback[]) => updateAt(i, { callbacks })}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
