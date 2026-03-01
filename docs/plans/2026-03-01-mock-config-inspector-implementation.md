# Mock Config Inspector Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Rebuild MockConfigPanel as the full inspector for mock endpoints, with sub-tabs for Config, Variations, and Callbacks editing.

**Architecture:** When a mock endpoint is selected, `EndpointConfig` renders `MockConfigPanel` directly (skipping its own tab layout). MockConfigPanel contains 3 sub-tabs sharing local state with debounced auto-save. Variations and Callbacks tabs provide inline expand-to-edit CRUD.

**Tech Stack:** React 19, shadcn/ui (Tabs, Input, Select, Switch, Button, Label, Badge), Zustand, MonacoBodyEditor, HeadersEditor

**Design doc:** `docs/plans/2026-03-01-mock-config-inspector-design.md`

---

### Task 1: Route mock endpoints to MockConfigPanel in EndpointConfig

**Files:**
- Modify: `src/features/endpoints/EndpointConfig.tsx`

**Step 1: Modify EndpointConfig to branch on endpoint type**

In `EndpointConfig`, when `endpoint.endpoint_type === 'mock'`, render the header (method badge, path, routing bar) followed by `MockConfigPanel` instead of the tabbed layout.

```tsx
// In EndpointConfig.tsx, add import at top:
import { MockConfigPanel } from './MockConfigPanel'

// Replace the return block (after the null check) with:
if (endpoint.endpoint_type === 'mock') {
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
        <MethodBadge method={endpoint.method} />
        <span className="font-mono text-[12px] font-medium text-text-0">
          {endpoint.path}
        </span>
      </div>
      <RoutingBar endpoint={endpoint} port={port} />
      <div className="border-b border-border" />
      <MockConfigPanel endpoint={endpoint} />
    </div>
  )
}

// Keep the existing return (tabs) for proxy/webhook endpoints as-is.
```

**Step 2: Verify it compiles**

Run: `pnpm build 2>&1 | head -20`
Expected: No errors (MockConfigPanel already exists and accepts `{ endpoint: Endpoint }`)

**Step 3: Commit**

```bash
git add src/features/endpoints/EndpointConfig.tsx
git commit -m "feat(endpoints): route mock endpoints to MockConfigPanel in inspector"
```

---

### Task 2: Refactor MockConfigPanel with sub-tabs (Config tab only)

**Files:**
- Modify: `src/features/endpoints/MockConfigPanel.tsx`

**Step 1: Rewrite MockConfigPanel with Tabs layout**

Replace the current flat form with a `<Tabs>` wrapper. The Config tab contains the existing form fields minus the variation/callback badge counts. Replace the custom toggle with shadcn `<Switch>`. The panel must fill its parent height.

```tsx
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
          <TabsTrigger value="config" className="h-7 px-3 text-[11px]">Config</TabsTrigger>
          <TabsTrigger value="variations" className="h-7 px-3 text-[11px]">
            Variations{local.variations.length > 0 ? ` (${local.variations.length})` : ''}
          </TabsTrigger>
          <TabsTrigger value="callbacks" className="h-7 px-3 text-[11px]">
            Callbacks{local.callbacks.length > 0 ? ` (${local.callbacks.length})` : ''}
          </TabsTrigger>
        </TabsList>
        {dirty && <span className="ml-auto text-[10px] text-yellow-500">Unsaved</span>}
      </div>
      <div className="border-b border-border" />
      <ScrollArea className="min-h-0 flex-1">
        <TabsContent value="config" className="mt-0">
          <ConfigTab local={local} update={update} />
        </TabsContent>
        <TabsContent value="variations" className="mt-0">
          <div className="p-4 text-[12px] text-text-2">Variations tab (Task 3)</div>
        </TabsContent>
        <TabsContent value="callbacks" className="mt-0">
          <div className="p-4 text-[12px] text-text-2">Callbacks tab (Task 4)</div>
        </TabsContent>
      </ScrollArea>
    </Tabs>
  )
}

function ConfigTab({ local, update }: { local: MockConfig; update: (patch: Partial<MockConfig>) => void }) {
  return (
    <div className="space-y-4 p-4">
      <div className="flex gap-4">
        <div className="flex-1 space-y-2">
          <Label className="text-[11px]">Response Type</Label>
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
          <Label className="text-[11px]">Status</Label>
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
          <Label className="text-[11px]">Delay (ms)</Label>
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
        <Label htmlFor="strict-templates" className="text-[11px]">Strict Templates</Label>
      </div>

      <div className="space-y-2">
        <Label className="text-[11px]">Headers</Label>
        <HeadersEditor
          headers={local.headers}
          onChange={(headers) => update({ headers })}
        />
      </div>

      <div className="space-y-2">
        <Label className="text-[11px]">Response Body</Label>
        <MonacoBodyEditor
          value={local.body}
          onChange={(body) => update({ body })}
          height="250px"
        />
      </div>
    </div>
  )
}
```

**Step 2: Verify it compiles**

Run: `pnpm build 2>&1 | head -20`
Expected: No errors

**Step 3: Commit**

```bash
git add src/features/endpoints/MockConfigPanel.tsx
git commit -m "feat(endpoints): rewrite MockConfigPanel with sub-tabs and Config tab"
```

---

### Task 3: Implement Callbacks tab

Build the Callbacks tab first because it's simpler (no sub-lists) and the same component will be reused for variation-level callbacks in Task 4.

**Files:**
- Create: `src/features/endpoints/tabs/callbacks-tab.tsx`
- Modify: `src/features/endpoints/MockConfigPanel.tsx` (import + wire up)

**Step 1: Create CallbacksTab component**

The component receives `callbacks: Callback[]` and `onChange: (callbacks: Callback[]) => void`. It shows a list with expand-to-edit inline editing.

```tsx
// src/features/endpoints/tabs/callbacks-tab.tsx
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
        <Button variant="ghost" size="sm" className="h-7 text-[11px] text-text-2" onClick={add}>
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
              <span className="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
                {cb.method}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-text-1">
                {cb.url || '(no URL)'}
              </span>
              <span className="shrink-0 text-[10px] text-text-2">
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
                    <Label className="text-[10px]">Method</Label>
                    <Select value={cb.method} onValueChange={(v) => updateAt(i, { method: v })}>
                      <SelectTrigger className="h-7 text-[11px]">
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
                    <Label className="text-[10px]">URL</Label>
                    <Input
                      className="h-7 text-[11px]"
                      value={cb.url}
                      onChange={(e) => updateAt(i, { url: e.target.value })}
                      placeholder="https://example.com/webhook"
                    />
                  </div>
                  <div className="w-20 space-y-1">
                    <Label className="text-[10px]">Delay (ms)</Label>
                    <Input
                      className="h-7 text-[11px]"
                      type="number"
                      min={0}
                      value={cb.delay_ms}
                      onChange={(e) => updateAt(i, { delay_ms: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Headers</Label>
                  <HeadersEditor
                    headers={cb.headers}
                    onChange={(headers) => updateAt(i, { headers })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Body</Label>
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
```

**Step 2: Wire into MockConfigPanel**

In `MockConfigPanel.tsx`, replace the placeholder callbacks TabsContent:

```tsx
// Add import:
import { CallbacksTab } from './tabs/callbacks-tab'

// Replace the callbacks TabsContent:
<TabsContent value="callbacks" className="mt-0">
  <CallbacksTab
    callbacks={local.callbacks}
    onChange={(callbacks) => update({ callbacks })}
  />
</TabsContent>
```

**Step 3: Verify it compiles**

Run: `pnpm build 2>&1 | head -20`
Expected: No errors

**Step 4: Commit**

```bash
git add src/features/endpoints/tabs/callbacks-tab.tsx src/features/endpoints/MockConfigPanel.tsx
git commit -m "feat(endpoints): add Callbacks tab with inline CRUD editing"
```

---

### Task 4: Implement Variations tab

**Files:**
- Create: `src/features/endpoints/tabs/variations-tab.tsx`
- Modify: `src/features/endpoints/MockConfigPanel.tsx` (import + wire up)

**Step 1: Create VariationsTab component**

The component receives `variations: ResponseVariation[]`, `responseType: ResponseType`, and `onChange`. Each variation has its own callbacks sub-list using the same `CallbacksTab` component.

```tsx
// src/features/endpoints/tabs/variations-tab.tsx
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
        <Button variant="ghost" size="sm" className="h-7 text-[11px] text-text-2" onClick={add}>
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
              <span className="rounded bg-green/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-green">
                {v.status_code}
              </span>
              {showWeight && v.weight !== null && (
                <span className="text-[10px] text-text-2">w:{v.weight}</span>
              )}
              {showCondition && v.condition && (
                <span className="min-w-0 flex-1 truncate text-[10px] text-text-2">
                  if: {v.condition}
                </span>
              )}
              <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-text-2">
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
                    <Label className="text-[10px]">Status</Label>
                    <Input
                      className="h-7 text-[11px]"
                      type="number"
                      min={100}
                      max={599}
                      value={v.status_code}
                      onChange={(e) => updateAt(i, { status_code: Number(e.target.value) })}
                    />
                  </div>
                  <div className="w-24 space-y-1">
                    <Label className="text-[10px]">Delay (ms)</Label>
                    <Input
                      className="h-7 text-[11px]"
                      type="number"
                      min={0}
                      value={v.delay ?? ''}
                      onChange={(e) => updateAt(i, { delay: e.target.value ? Number(e.target.value) : null })}
                      placeholder="None"
                    />
                  </div>
                  {showWeight && (
                    <div className="w-24 space-y-1">
                      <Label className="text-[10px]">Weight</Label>
                      <Input
                        className="h-7 text-[11px]"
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
                    <Label className="text-[10px]">Condition</Label>
                    <Input
                      className="h-7 text-[11px]"
                      value={v.condition ?? ''}
                      onChange={(e) => updateAt(i, { condition: e.target.value || null })}
                      placeholder='e.g. req.headers["x-variant"] == "a"'
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-[10px]">Headers</Label>
                  <HeadersEditor
                    headers={v.headers}
                    onChange={(headers) => updateAt(i, { headers })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Body</Label>
                  <MonacoBodyEditor
                    value={v.body}
                    onChange={(body) => updateAt(i, { body })}
                    height="150px"
                  />
                </div>
                {v.callbacks.length > 0 || expandedIndex === i ? (
                  <div className="space-y-1">
                    <Label className="text-[10px]">Variation Callbacks</Label>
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
```

**Step 2: Wire into MockConfigPanel**

In `MockConfigPanel.tsx`, replace the placeholder variations TabsContent:

```tsx
// Add import:
import { VariationsTab } from './tabs/variations-tab'

// Replace the variations TabsContent:
<TabsContent value="variations" className="mt-0">
  <VariationsTab
    variations={local.variations}
    responseType={local.response_type}
    onChange={(variations) => update({ variations })}
  />
</TabsContent>
```

**Step 3: Verify it compiles**

Run: `pnpm build 2>&1 | head -20`
Expected: No errors

**Step 4: Commit**

```bash
git add src/features/endpoints/tabs/variations-tab.tsx src/features/endpoints/MockConfigPanel.tsx
git commit -m "feat(endpoints): add Variations tab with inline CRUD and nested callbacks"
```

---

### Task 5: Write tests for MockConfigPanel

**Files:**
- Create: `src/features/endpoints/__tests__/mock-config-panel.test.tsx`

**Step 1: Write rendering and interaction tests**

Test the key behaviors: tab switching, config editing triggers update, adding/removing variations and callbacks.

```tsx
// src/features/endpoints/__tests__/mock-config-panel.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockConfigPanel } from '../MockConfigPanel'
import type { Endpoint, MockConfig } from '@/shared/types'

const mockUpdateEndpoint = vi.fn()

vi.mock('@/shared/stores', () => ({
  useEndpointStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ updateEndpoint: mockUpdateEndpoint }),
}))

vi.mock('../MonacoBodyEditor', () => ({
  MonacoBodyEditor: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <textarea data-testid="body-editor" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}))

const mockConfig: MockConfig = {
  response_type: 'static',
  status_code: 200,
  headers: { 'Content-Type': 'application/json' },
  body: '{"ok":true}',
  delay: null,
  variations: [],
  strict_templates: false,
  callbacks: [],
}

const mockEndpoint: Endpoint = {
  id: 'ep-1',
  project_id: 'proj-1',
  endpoint_type: 'mock',
  name: 'Test',
  path: '/api/test',
  method: 'GET',
  enabled: true,
  config: mockConfig,
  operation_id: null,
  folder_path: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('MockConfigPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  it('renders three sub-tabs', () => {
    render(<MockConfigPanel endpoint={mockEndpoint} />)
    expect(screen.getByRole('tab', { name: /config/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /variations/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /callbacks/i })).toBeInTheDocument()
  })

  it('shows config form fields on Config tab', () => {
    render(<MockConfigPanel endpoint={mockEndpoint} />)
    expect(screen.getByLabelText(/status/i)).toHaveValue(200)
    expect(screen.getByTestId('body-editor')).toHaveValue('{"ok":true}')
  })

  it('shows empty state on Variations tab', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<MockConfigPanel endpoint={mockEndpoint} />)
    await user.click(screen.getByRole('tab', { name: /variations/i }))
    expect(screen.getByText(/no variations configured/i)).toBeInTheDocument()
  })

  it('shows empty state on Callbacks tab', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<MockConfigPanel endpoint={mockEndpoint} />)
    await user.click(screen.getByRole('tab', { name: /callbacks/i }))
    expect(screen.getByText(/no callbacks configured/i)).toBeInTheDocument()
  })

  it('debounce-saves config changes after 1s', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<MockConfigPanel endpoint={mockEndpoint} />)

    const statusInput = screen.getByLabelText(/status/i)
    await user.clear(statusInput)
    await user.type(statusInput, '404')

    expect(mockUpdateEndpoint).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(mockUpdateEndpoint).toHaveBeenCalledWith('ep-1', {
      config: expect.objectContaining({ status_code: 404 }),
    })
  })
})
```

**Step 2: Run tests**

Run: `pnpm test -- src/features/endpoints/__tests__/mock-config-panel.test.tsx`
Expected: All tests pass

**Step 3: Commit**

```bash
git add src/features/endpoints/__tests__/mock-config-panel.test.tsx
git commit -m "test(endpoints): add MockConfigPanel rendering and interaction tests"
```

---

### Task 6: Final verification and cleanup

**Step 1: Run full test suite**

Run: `pnpm test`
Expected: All tests pass

**Step 2: Run production build**

Run: `pnpm build`
Expected: No errors

**Step 3: Remove unused imports from old MockConfigPanel**

Check if `Badge` import in any file now references the removed badge counts. Clean up any dead imports.

**Step 4: Commit if any cleanup was needed**

```bash
git add -u
git commit -m "chore(endpoints): clean up unused imports after MockConfigPanel rewrite"
```
