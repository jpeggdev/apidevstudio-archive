# Phase 3: Endpoints Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Add endpoint management UI -- store, sidebar list, type-specific config panels in Inspector, create dialog, Monaco body editor.

**Architecture:** One shared Zustand store (`endpointStore`) for CRUD/selection. Three config panel components discriminated by `endpoint_type`, rendered in the Inspector panel. Sidebar groups endpoints by type then folder. Monaco editor for response bodies.

**Tech Stack:** React 19, Zustand 5, Tailwind CSS 4, shadcn/ui (new-york), Monaco Editor, Vitest

**Design doc:** `docs/plans/2026-02-20-endpoints-design.md`

---

### Task 1: Install dependencies and shadcn components

**Files:**
- Modify: `package.json`
- Create: `src/shared/components/ui/select.tsx`
- Create: `src/shared/components/ui/switch.tsx`
- Create: `src/shared/components/ui/collapsible.tsx`
- Create: `src/shared/components/ui/label.tsx`

**Step 1: Install Monaco editor**

Run: `pnpm add @monaco-editor/react`

**Step 2: Install shadcn components**

Run:
```bash
pnpm dlx shadcn@latest add select switch collapsible label
```

These install to `src/shared/components/ui/` per `components.json` aliases.

**Step 3: Verify installation**

Run: `npx tsc --noEmit`
Expected: No errors (or only pre-existing ones)

**Step 4: Commit**

```bash
git add package.json pnpm-lock.yaml src/shared/components/ui/select.tsx src/shared/components/ui/switch.tsx src/shared/components/ui/collapsible.tsx src/shared/components/ui/label.tsx
git commit -m "chore: add monaco-editor, select, switch, collapsible, label"
```

---

### Task 2: Endpoint store -- tests

**Files:**
- Create: `src/shared/stores/__tests__/endpointStore.test.ts`

**Context:** Follow the exact mocking pattern from `settingsStore.test.ts`:
- Define mock functions before `vi.mock()`
- Use `vi.mock('@/services/tauri', ...)` to mock `endpointCommands`
- Use dynamic import `await import('../endpointStore')` after mock setup
- Reset state in `beforeEach`

**Existing IPC types** (from `src/services/tauri/endpoints.ts`):
- `endpointCommands.list(projectId)` returns `Endpoint[]`
- `endpointCommands.create(endpoint: NewEndpoint)` returns `Endpoint`
- `endpointCommands.update(id, data: UpdateEndpointData)` returns `Endpoint`
- `endpointCommands.delete(id)` returns `void`

**Existing types** (from `src/shared/types/endpoint.ts`):
- `Endpoint`, `EndpointType`, `HttpMethod`, `MockConfig`, `ProxyConfig`, `WebhookConfig`

**Step 1: Write the test file**

```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Endpoint, MockConfig } from '@/shared/types'

const mockEndpoint: Endpoint = {
  id: 'ep-1',
  project_id: 'proj-1',
  endpoint_type: 'mock',
  name: 'Get Users',
  path: '/api/users',
  method: 'GET',
  enabled: true,
  config: {
    response_type: 'static',
    status_code: 200,
    headers: { 'Content-Type': 'application/json' },
    body: '[]',
    delay: null,
    variations: [],
    strict_templates: false,
    callbacks: [],
  } satisfies MockConfig,
  operation_id: null,
  folder_path: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const mockList = vi.fn()
const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockDelete = vi.fn()

vi.mock('@/services/tauri', () => ({
  endpointCommands: {
    list: (...args: unknown[]) => mockList(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}))

const { useEndpointStore } = await import('../endpointStore')

describe('endpointStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useEndpointStore.setState({
      endpoints: [],
      selectedEndpointId: null,
      search: '',
      loading: false,
    })
  })

  describe('loadEndpoints', () => {
    it('fetches endpoints for a project', async () => {
      mockList.mockResolvedValue([mockEndpoint])

      await useEndpointStore.getState().loadEndpoints('proj-1')

      expect(mockList).toHaveBeenCalledWith('proj-1')
      expect(useEndpointStore.getState().endpoints).toEqual([mockEndpoint])
      expect(useEndpointStore.getState().loading).toBe(false)
    })

    it('sets loading false on error', async () => {
      mockList.mockRejectedValue(new Error('network'))

      await useEndpointStore.getState().loadEndpoints('proj-1')

      expect(useEndpointStore.getState().endpoints).toEqual([])
      expect(useEndpointStore.getState().loading).toBe(false)
    })

    it('clears selection when loading new project', async () => {
      useEndpointStore.setState({ selectedEndpointId: 'ep-1' })
      mockList.mockResolvedValue([])

      await useEndpointStore.getState().loadEndpoints('proj-2')

      expect(useEndpointStore.getState().selectedEndpointId).toBeNull()
    })
  })

  describe('createEndpoint', () => {
    it('creates endpoint and selects it', async () => {
      const newEndpoint = { ...mockEndpoint, id: 'ep-2', name: 'New' }
      mockCreate.mockResolvedValue(newEndpoint)

      await useEndpointStore.getState().createEndpoint({
        project_id: 'proj-1',
        endpoint_type: 'mock',
        name: 'New',
        path: '/api/new',
        method: 'POST',
        config: mockEndpoint.config,
      })

      expect(mockCreate).toHaveBeenCalledOnce()
      expect(useEndpointStore.getState().endpoints).toContainEqual(newEndpoint)
      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-2')
    })
  })

  describe('updateEndpoint', () => {
    it('updates endpoint in list', async () => {
      useEndpointStore.setState({ endpoints: [mockEndpoint] })
      const updated = { ...mockEndpoint, name: 'Updated' }
      mockUpdate.mockResolvedValue(updated)

      await useEndpointStore.getState().updateEndpoint('ep-1', { name: 'Updated' })

      expect(mockUpdate).toHaveBeenCalledWith('ep-1', { name: 'Updated' })
      expect(useEndpointStore.getState().endpoints[0].name).toBe('Updated')
    })
  })

  describe('deleteEndpoint', () => {
    it('removes endpoint and clears selection if deleted', async () => {
      useEndpointStore.setState({
        endpoints: [mockEndpoint],
        selectedEndpointId: 'ep-1',
      })
      mockDelete.mockResolvedValue(undefined)

      await useEndpointStore.getState().deleteEndpoint('ep-1')

      expect(mockDelete).toHaveBeenCalledWith('ep-1')
      expect(useEndpointStore.getState().endpoints).toEqual([])
      expect(useEndpointStore.getState().selectedEndpointId).toBeNull()
    })

    it('keeps selection if different endpoint deleted', async () => {
      const ep2 = { ...mockEndpoint, id: 'ep-2' }
      useEndpointStore.setState({
        endpoints: [mockEndpoint, ep2],
        selectedEndpointId: 'ep-2',
      })
      mockDelete.mockResolvedValue(undefined)

      await useEndpointStore.getState().deleteEndpoint('ep-1')

      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-2')
    })
  })

  describe('toggleEnabled', () => {
    it('flips enabled state', async () => {
      useEndpointStore.setState({ endpoints: [mockEndpoint] })
      const toggled = { ...mockEndpoint, enabled: false }
      mockUpdate.mockResolvedValue(toggled)

      await useEndpointStore.getState().toggleEnabled('ep-1')

      expect(mockUpdate).toHaveBeenCalledWith('ep-1', { enabled: false })
      expect(useEndpointStore.getState().endpoints[0].enabled).toBe(false)
    })
  })

  describe('selectEndpoint', () => {
    it('sets selected endpoint id', () => {
      useEndpointStore.getState().selectEndpoint('ep-1')
      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-1')
    })

    it('clears selection with null', () => {
      useEndpointStore.setState({ selectedEndpointId: 'ep-1' })
      useEndpointStore.getState().selectEndpoint(null)
      expect(useEndpointStore.getState().selectedEndpointId).toBeNull()
    })
  })

  describe('setSearch', () => {
    it('sets search text', () => {
      useEndpointStore.getState().setSearch('users')
      expect(useEndpointStore.getState().search).toBe('users')
    })
  })
})
```

**Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/shared/stores/__tests__/endpointStore.test.ts`
Expected: FAIL -- `endpointStore` module does not exist yet

**Step 3: Commit the test file**

```bash
git add src/shared/stores/__tests__/endpointStore.test.ts
git commit -m "test: add endpointStore tests (red)"
```

---

### Task 3: Endpoint store -- implementation

**Files:**
- Create: `src/shared/stores/endpointStore.ts`
- Modify: `src/shared/stores/index.ts` (add export)

**Step 1: Write the store**

```typescript
import { create } from 'zustand'
import { endpointCommands } from '@/services/tauri'
import type { Endpoint } from '@/shared/types'
import type { NewEndpoint, UpdateEndpointData } from '@/services/tauri/endpoints'

interface EndpointState {
  endpoints: Endpoint[]
  selectedEndpointId: string | null
  search: string
  loading: boolean
  loadEndpoints: (projectId: string) => Promise<void>
  createEndpoint: (data: NewEndpoint) => Promise<void>
  updateEndpoint: (id: string, data: UpdateEndpointData) => Promise<void>
  deleteEndpoint: (id: string) => Promise<void>
  toggleEnabled: (id: string) => Promise<void>
  selectEndpoint: (id: string | null) => void
  setSearch: (search: string) => void
}

export const useEndpointStore = create<EndpointState>((set, get) => ({
  endpoints: [],
  selectedEndpointId: null,
  search: '',
  loading: false,

  loadEndpoints: async (projectId) => {
    set({ loading: true, selectedEndpointId: null })
    try {
      const endpoints = await endpointCommands.list(projectId)
      set({ endpoints, loading: false })
    } catch (e) {
      console.error('Failed to load endpoints:', e)
      set({ loading: false })
    }
  },

  createEndpoint: async (data) => {
    const endpoint = await endpointCommands.create(data)
    set((s) => ({
      endpoints: [...s.endpoints, endpoint],
      selectedEndpointId: endpoint.id,
    }))
  },

  updateEndpoint: async (id, data) => {
    const updated = await endpointCommands.update(id, data)
    set((s) => ({
      endpoints: s.endpoints.map((ep) => (ep.id === id ? updated : ep)),
    }))
  },

  deleteEndpoint: async (id) => {
    await endpointCommands.delete(id)
    set((s) => ({
      endpoints: s.endpoints.filter((ep) => ep.id !== id),
      selectedEndpointId: s.selectedEndpointId === id ? null : s.selectedEndpointId,
    }))
  },

  toggleEnabled: async (id) => {
    const endpoint = get().endpoints.find((ep) => ep.id === id)
    if (!endpoint) return
    const updated = await endpointCommands.update(id, { enabled: !endpoint.enabled })
    set((s) => ({
      endpoints: s.endpoints.map((ep) => (ep.id === id ? updated : ep)),
    }))
  },

  selectEndpoint: (id) => set({ selectedEndpointId: id }),

  setSearch: (search) => set({ search }),
}))
```

**Step 2: Add export to barrel file**

Add to `src/shared/stores/index.ts`:
```typescript
export { useEndpointStore } from './endpointStore'
```

**Step 3: Run tests to verify they pass**

Run: `pnpm vitest run src/shared/stores/__tests__/endpointStore.test.ts`
Expected: All tests PASS

**Step 4: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 5: Commit**

```bash
git add src/shared/stores/endpointStore.ts src/shared/stores/index.ts
git commit -m "feat(endpoints): add endpointStore with CRUD, selection, and search"
```

---

### Task 4: Wire endpoint loading into app init

**Files:**
- Modify: `src/app/useAppInit.ts`

**Context:** Currently loads settings and projects. Add endpoint loading after projects load, using the active project ID.

**Step 1: Update useAppInit**

Add endpoint loading after project load:

```typescript
import { useEffect, useState } from 'react'
import { useSettingsStore, useProjectStore, useEndpointStore } from '@/shared/stores'

export function useAppInit() {
  const [ready, setReady] = useState(false)
  const loadSettings = useSettingsStore((s) => s.load)
  const loadProjects = useProjectStore((s) => s.load)
  const loadEndpoints = useEndpointStore((s) => s.loadEndpoints)

  useEffect(() => {
    async function init() {
      try {
        await loadSettings()
        await loadProjects()
        const activeProject = useProjectStore.getState().activeProject
        if (activeProject) {
          await loadEndpoints(activeProject.id)
        }
      } catch (e) {
        console.error('App init failed:', e)
      }
      setReady(true)
    }
    init()
  }, [loadSettings, loadProjects, loadEndpoints])

  return ready
}
```

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Run all tests**

Run: `pnpm vitest run`
Expected: All tests pass

**Step 4: Commit**

```bash
git add src/app/useAppInit.ts
git commit -m "feat(endpoints): load endpoints on app init"
```

---

### Task 5: Endpoint sidebar -- EndpointItem component

**Files:**
- Create: `src/features/endpoints/EndpointItem.tsx`

**Context:** Single endpoint row in sidebar. Shows method badge (colored), name, click to select, right-click context menu deferred. Enabled toggle via switch.

Method badge colors (from CLAUDE.md): GET=green, POST=blue/accent, PUT=yellow, DELETE=red, PATCH=orange, OPTIONS/HEAD=gray.

**Step 1: Write the component**

```tsx
import { useEndpointStore } from '@/shared/stores'
import { Badge } from '@/shared/components/ui/badge'
import type { Endpoint, HttpMethod } from '@/shared/types'

const METHOD_COLORS: Record<HttpMethod, string> = {
  GET: 'bg-green-600 text-white',
  POST: 'bg-blue-600 text-white',
  PUT: 'bg-yellow-600 text-white',
  PATCH: 'bg-orange-600 text-white',
  DELETE: 'bg-red-600 text-white',
  OPTIONS: 'bg-zinc-500 text-white',
  HEAD: 'bg-zinc-500 text-white',
}

interface EndpointItemProps {
  endpoint: Endpoint
}

export function EndpointItem({ endpoint }: EndpointItemProps) {
  const selectedId = useEndpointStore((s) => s.selectedEndpointId)
  const selectEndpoint = useEndpointStore((s) => s.selectEndpoint)
  const toggleEnabled = useEndpointStore((s) => s.toggleEnabled)
  const isSelected = selectedId === endpoint.id

  return (
    <button
      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm ${
        isSelected
          ? 'bg-accent text-accent-foreground'
          : 'text-text-1 hover:bg-bg-hover'
      } ${!endpoint.enabled ? 'opacity-50' : ''}`}
      onClick={() => selectEndpoint(endpoint.id)}
    >
      <Badge
        className={`${METHOD_COLORS[endpoint.method]} shrink-0 px-1 py-0 text-[10px] font-bold leading-4 rounded`}
      >
        {endpoint.method.slice(0, 3)}
      </Badge>
      <span className="truncate flex-1">{endpoint.name || endpoint.path}</span>
      <button
        className={`shrink-0 h-3 w-6 rounded-full transition-colors ${
          endpoint.enabled ? 'bg-green-500' : 'bg-zinc-400'
        }`}
        onClick={(e) => {
          e.stopPropagation()
          toggleEnabled(endpoint.id)
        }}
        aria-label={endpoint.enabled ? 'Disable endpoint' : 'Enable endpoint'}
      >
        <span
          className={`block h-2.5 w-2.5 rounded-full bg-white shadow transition-transform ${
            endpoint.enabled ? 'translate-x-3' : 'translate-x-0.5'
          }`}
        />
      </button>
    </button>
  )
}
```

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/features/endpoints/EndpointItem.tsx
git commit -m "feat(endpoints): add EndpointItem sidebar component"
```

---

### Task 6: Endpoint sidebar -- EndpointGroup component

**Files:**
- Create: `src/features/endpoints/EndpointGroup.tsx`

**Context:** Collapsible section for a type (Mock, Proxy, Webhook). Shows endpoint count. Within each type, endpoints are grouped by `folder_path` -- empty string is root level, non-empty creates a folder subheading.

**Step 1: Write the component**

```tsx
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { EndpointItem } from './EndpointItem'
import type { Endpoint, EndpointType } from '@/shared/types'

const TYPE_LABELS: Record<EndpointType, string> = {
  mock: 'Mock',
  proxy: 'Proxy',
  webhook: 'Webhook',
}

interface EndpointGroupProps {
  type: EndpointType
  endpoints: Endpoint[]
}

export function EndpointGroup({ type, endpoints }: EndpointGroupProps) {
  const [open, setOpen] = useState(true)

  if (endpoints.length === 0) return null

  // Group by folder_path
  const folders = new Map<string, Endpoint[]>()
  for (const ep of endpoints) {
    const folder = ep.folder_path || ''
    if (!folders.has(folder)) folders.set(folder, [])
    folders.get(folder)!.push(ep)
  }

  // Sort folders: root first, then alphabetically
  const sortedFolders = [...folders.entries()].sort(([a], [b]) => {
    if (a === '') return -1
    if (b === '') return 1
    return a.localeCompare(b)
  })

  return (
    <div>
      <button
        className="flex w-full items-center gap-1 px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-text-2 hover:text-text-1"
        onClick={() => setOpen(!open)}
      >
        <ChevronRight
          size={14}
          className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
        />
        <span>{TYPE_LABELS[type]}</span>
        <span className="ml-auto text-[10px] font-normal text-text-3">
          {endpoints.length}
        </span>
      </button>
      {open && (
        <div className="pl-2">
          {sortedFolders.map(([folder, eps]) => (
            <div key={folder}>
              {folder && (
                <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-text-3">
                  {folder}
                </div>
              )}
              {eps.map((ep) => (
                <EndpointItem key={ep.id} endpoint={ep} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
```

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/features/endpoints/EndpointGroup.tsx
git commit -m "feat(endpoints): add EndpointGroup collapsible sidebar section"
```

---

### Task 7: Endpoint sidebar -- EndpointSidebar and wiring

**Files:**
- Create: `src/features/endpoints/EndpointSidebar.tsx`
- Modify: `src/app/Sidebar.tsx`

**Context:** The sidebar currently renders only the section label with an empty content area. When `activeSection === 'endpoints'`, render the EndpointSidebar inside it.

**Step 1: Write EndpointSidebar**

```tsx
import { useMemo } from 'react'
import { Plus, Search } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { useEndpointStore } from '@/shared/stores'
import { EndpointGroup } from './EndpointGroup'
import type { EndpointType } from '@/shared/types'

const ENDPOINT_TYPES: EndpointType[] = ['mock', 'proxy', 'webhook']

interface EndpointSidebarProps {
  onCreateClick: () => void
}

export function EndpointSidebar({ onCreateClick }: EndpointSidebarProps) {
  const endpoints = useEndpointStore((s) => s.endpoints)
  const search = useEndpointStore((s) => s.search)
  const setSearch = useEndpointStore((s) => s.setSearch)

  const filtered = useMemo(() => {
    if (!search) return endpoints
    const q = search.toLowerCase()
    return endpoints.filter(
      (ep) =>
        ep.name.toLowerCase().includes(q) ||
        ep.path.toLowerCase().includes(q)
    )
  }, [endpoints, search])

  const grouped = useMemo(() => {
    const map = new Map<EndpointType, typeof filtered>()
    for (const type of ENDPOINT_TYPES) {
      map.set(type, filtered.filter((ep) => ep.endpoint_type === type))
    }
    return map
  }, [filtered])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 px-2 pb-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-3" />
          <Input
            className="h-7 pl-7 text-xs"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={onCreateClick}
          aria-label="Create endpoint"
        >
          <Plus size={16} />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto px-1">
        {ENDPOINT_TYPES.map((type) => (
          <EndpointGroup
            key={type}
            type={type}
            endpoints={grouped.get(type) ?? []}
          />
        ))}
      </div>
    </div>
  )
}
```

**Step 2: Update Sidebar.tsx**

Replace the empty `<div className="flex-1 overflow-y-auto" />` with conditional rendering:

```tsx
import { useState } from 'react'
import { useUiStore } from '@/shared/stores'
import { EndpointSidebar } from '@/features/endpoints/EndpointSidebar'
import { CreateEndpointDialog } from '@/features/endpoints/CreateEndpointDialog'

export function Sidebar() {
  const activeSection = useUiStore((s) => s.activeSection)
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  if (sidebarCollapsed) return null

  return (
    <div className="flex w-[220px] shrink-0 flex-col border-r border-border bg-bg-base">
      <div className="flex h-10 shrink-0 items-center px-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-2">
          {activeSection}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {activeSection === 'endpoints' && (
          <EndpointSidebar onCreateClick={() => setCreateDialogOpen(true)} />
        )}
      </div>
      <CreateEndpointDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  )
}
```

Note: `CreateEndpointDialog` doesn't exist yet -- it will be created in Task 10. For now, create a stub so TypeScript doesn't break:

Create `src/features/endpoints/CreateEndpointDialog.tsx` with a minimal stub:

```tsx
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'

interface CreateEndpointDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateEndpointDialog({ open, onOpenChange }: CreateEndpointDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Endpoint</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-text-2">Coming soon...</p>
      </DialogContent>
    </Dialog>
  )
}
```

**Step 3: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 4: Commit**

```bash
git add src/features/endpoints/EndpointSidebar.tsx src/features/endpoints/CreateEndpointDialog.tsx src/app/Sidebar.tsx
git commit -m "feat(endpoints): add endpoint sidebar with search, groups, and create stub"
```

---

### Task 8: Shared components -- HeadersEditor

**Files:**
- Create: `src/features/endpoints/HeadersEditor.tsx`

**Context:** Key-value list editor for HTTP headers. Used by MockConfigPanel and WebhookConfigPanel. Each row: key input, value input, delete button. "Add header" button at bottom.

**Step 1: Write the component**

```tsx
import { Plus, Trash2 } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'

interface HeadersEditorProps {
  headers: Record<string, string>
  onChange: (headers: Record<string, string>) => void
}

export function HeadersEditor({ headers, onChange }: HeadersEditorProps) {
  const entries = Object.entries(headers)

  const updateKey = (oldKey: string, newKey: string) => {
    const updated: Record<string, string> = {}
    for (const [k, v] of Object.entries(headers)) {
      updated[k === oldKey ? newKey : k] = v
    }
    onChange(updated)
  }

  const updateValue = (key: string, value: string) => {
    onChange({ ...headers, [key]: value })
  }

  const addHeader = () => {
    onChange({ ...headers, '': '' })
  }

  const removeHeader = (key: string) => {
    const { [key]: _, ...rest } = headers
    onChange(rest)
  }

  return (
    <div className="space-y-1">
      {entries.map(([key, value], i) => (
        <div key={i} className="flex items-center gap-1">
          <Input
            className="h-7 text-xs flex-1"
            placeholder="Header name"
            value={key}
            onChange={(e) => updateKey(key, e.target.value)}
          />
          <Input
            className="h-7 text-xs flex-1"
            placeholder="Value"
            value={value}
            onChange={(e) => updateValue(key, e.target.value)}
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 text-text-3 hover:text-red-500"
            onClick={() => removeHeader(key)}
            aria-label="Remove header"
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ))}
      <Button
        variant="ghost"
        size="sm"
        className="h-7 text-xs text-text-2"
        onClick={addHeader}
      >
        <Plus size={14} className="mr-1" />
        Add header
      </Button>
    </div>
  )
}
```

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/features/endpoints/HeadersEditor.tsx
git commit -m "feat(endpoints): add HeadersEditor key-value component"
```

---

### Task 9: Shared components -- MonacoBodyEditor

**Files:**
- Create: `src/features/endpoints/MonacoBodyEditor.tsx`

**Context:** Wrapper around `@monaco-editor/react` configured for JSON editing. Used for mock response bodies and webhook response bodies. Respects the app theme (dark/light).

**Step 1: Write the component**

```tsx
import Editor from '@monaco-editor/react'
import { useSettingsStore } from '@/shared/stores'

interface MonacoBodyEditorProps {
  value: string
  onChange: (value: string) => void
  language?: string
  height?: string
}

export function MonacoBodyEditor({
  value,
  onChange,
  language = 'json',
  height = '200px',
}: MonacoBodyEditorProps) {
  const theme = useSettingsStore((s) => s.settings?.theme)
  const resolvedTheme =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'vs-dark'
        : 'light'
      : theme === 'dark'
        ? 'vs-dark'
        : 'light'

  return (
    <div className="overflow-hidden rounded border border-border">
      <Editor
        height={height}
        language={language}
        value={value}
        theme={resolvedTheme}
        onChange={(v) => onChange(v ?? '')}
        options={{
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          lineNumbers: 'on',
          tabSize: 2,
          wordWrap: 'on',
          automaticLayout: true,
        }}
      />
    </div>
  )
}
```

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/features/endpoints/MonacoBodyEditor.tsx
git commit -m "feat(endpoints): add MonacoBodyEditor component"
```

---

### Task 10: Create Endpoint Dialog (replace stub)

**Files:**
- Modify: `src/features/endpoints/CreateEndpointDialog.tsx`

**Context:** Replace the stub from Task 7. Modal dialog with: type selector (3 buttons), name, path, method, optional folder. On submit, calls `endpointStore.createEndpoint()` with default configs per type.

**Step 1: Write the full dialog**

```tsx
import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { Label } from '@/shared/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { useEndpointStore, useProjectStore } from '@/shared/stores'
import type { EndpointType, HttpMethod, MockConfig, ProxyConfig, WebhookConfig } from '@/shared/types'

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']

const DEFAULT_MOCK_CONFIG: MockConfig = {
  response_type: 'static',
  status_code: 200,
  headers: { 'Content-Type': 'application/json' },
  body: '{}',
  delay: null,
  variations: [],
  strict_templates: false,
  callbacks: [],
}

const DEFAULT_PROXY_CONFIG: ProxyConfig = {
  target_url: '',
  change_origin: true,
  preserve_host_header: false,
  follow_redirects: true,
  max_redirects: 5,
  timeout: 30000,
  record_responses: false,
  auth: null,
  mode: 'live',
  mock_selection: 'most_recent',
  mock_match: null,
  path_rewrite: null,
}

const DEFAULT_WEBHOOK_CONFIG: WebhookConfig = {
  forward_to: null,
  forward_headers: true,
  auto_respond: true,
  response_body: null,
}

function getDefaultConfig(type: EndpointType) {
  switch (type) {
    case 'mock': return DEFAULT_MOCK_CONFIG
    case 'proxy': return DEFAULT_PROXY_CONFIG
    case 'webhook': return DEFAULT_WEBHOOK_CONFIG
  }
}

interface CreateEndpointDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateEndpointDialog({ open, onOpenChange }: CreateEndpointDialogProps) {
  const createEndpoint = useEndpointStore((s) => s.createEndpoint)
  const activeProject = useProjectStore((s) => s.activeProject)

  const [type, setType] = useState<EndpointType>('mock')
  const [name, setName] = useState('')
  const [path, setPath] = useState('/')
  const [method, setMethod] = useState<HttpMethod>('GET')
  const [folder, setFolder] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const reset = () => {
    setType('mock')
    setName('')
    setPath('/')
    setMethod('GET')
    setFolder('')
    setSubmitting(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeProject || !name.trim() || !path.trim()) return

    setSubmitting(true)
    try {
      await createEndpoint({
        project_id: activeProject.id,
        endpoint_type: type,
        name: name.trim(),
        path: path.startsWith('/') ? path.trim() : `/${path.trim()}`,
        method,
        config: getDefaultConfig(type),
      })
      reset()
      onOpenChange(false)
    } catch (e) {
      console.error('Failed to create endpoint:', e)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Endpoint</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Type</Label>
            <div className="flex gap-2">
              {(['mock', 'proxy', 'webhook'] as EndpointType[]).map((t) => (
                <Button
                  key={t}
                  type="button"
                  variant={type === t ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setType(t)}
                  className="flex-1 capitalize"
                >
                  {t}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ep-name">Name</Label>
            <Input
              id="ep-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Get Users"
              required
            />
          </div>

          <div className="flex gap-2">
            <div className="space-y-2 w-28">
              <Label>Method</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as HttpMethod)}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HTTP_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 flex-1">
              <Label htmlFor="ep-path">Path</Label>
              <Input
                id="ep-path"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="/api/users"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ep-folder">Folder (optional)</Label>
            <Input
              id="ep-folder"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              placeholder="users/auth"
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={submitting || !name.trim() || !path.trim()}>
              {submitting ? 'Creating...' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
```

Note: The `folder` state is captured but not passed to `createEndpoint` because `NewEndpoint` (from `src/services/tauri/endpoints.ts`) doesn't include `folder_path`. The folder can be set via a follow-up `updateEndpoint` call if the backend supports it, or we skip it for now. Check `NewEndpoint` -- if it doesn't include `folder_path`, omit the folder field from the dialog entirely and remove the state + UI for it.

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/features/endpoints/CreateEndpointDialog.tsx
git commit -m "feat(endpoints): implement CreateEndpointDialog with type selector"
```

---

### Task 11: EndpointConfig wrapper and Inspector wiring

**Files:**
- Create: `src/features/endpoints/EndpointConfig.tsx`
- Modify: `src/app/MainPanels.tsx`

**Context:** When an endpoint is selected and `activeSection === 'endpoints'`, the Inspector panel renders `EndpointConfig` which delegates to the right config panel based on `endpoint_type`.

**Step 1: Write EndpointConfig**

```tsx
import { useEndpointStore, useUiStore } from '@/shared/stores'
import { MockConfigPanel } from './MockConfigPanel'
import { ProxyConfigPanel } from './ProxyConfigPanel'
import { WebhookConfigPanel } from './WebhookConfigPanel'

export function EndpointConfig() {
  const endpoints = useEndpointStore((s) => s.endpoints)
  const selectedId = useEndpointStore((s) => s.selectedEndpointId)
  const endpoint = endpoints.find((ep) => ep.id === selectedId)

  if (!endpoint) {
    return (
      <div className="flex h-full items-center justify-center text-text-2 text-sm">
        Select an endpoint to configure
      </div>
    )
  }

  switch (endpoint.endpoint_type) {
    case 'mock':
      return <MockConfigPanel endpoint={endpoint} />
    case 'proxy':
      return <ProxyConfigPanel endpoint={endpoint} />
    case 'webhook':
      return <WebhookConfigPanel endpoint={endpoint} />
  }
}
```

Note: The config panel components don't exist yet. Create stubs for now:

Create `src/features/endpoints/MockConfigPanel.tsx`:
```tsx
import type { Endpoint } from '@/shared/types'

export function MockConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  return (
    <div className="p-4 text-sm text-text-2">
      Mock config for: {endpoint.name}
    </div>
  )
}
```

Create `src/features/endpoints/ProxyConfigPanel.tsx`:
```tsx
import type { Endpoint } from '@/shared/types'

export function ProxyConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  return (
    <div className="p-4 text-sm text-text-2">
      Proxy config for: {endpoint.name}
    </div>
  )
}
```

Create `src/features/endpoints/WebhookConfigPanel.tsx`:
```tsx
import type { Endpoint } from '@/shared/types'

export function WebhookConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  return (
    <div className="p-4 text-sm text-text-2">
      Webhook config for: {endpoint.name}
    </div>
  )
}
```

**Step 2: Update MainPanels.tsx Inspector panel**

Replace the Inspector `PanelPlaceholder` with conditional rendering:

```tsx
import { Group, Panel, Separator } from 'react-resizable-panels'
import { useUiStore, useEndpointStore } from '@/shared/stores'
import { EndpointConfig } from '@/features/endpoints/EndpointConfig'

function ResizeHandle({ orientation = 'horizontal' }: { orientation?: 'horizontal' | 'vertical' }) {
  const isHorizontal = orientation === 'horizontal'
  return (
    <Separator
      className={`group relative flex items-center justify-center ${
        isHorizontal ? 'w-px' : 'h-px'
      }`}
    >
      <div
        className={`bg-border group-hover:bg-accent group-data-[resize-handle-active]:bg-accent ${
          isHorizontal ? 'h-full w-px' : 'h-px w-full'
        }`}
      />
    </Separator>
  )
}

function PanelPlaceholder({ name }: { name: string }) {
  return (
    <div className="flex h-full items-center justify-center text-text-2">
      {name}
    </div>
  )
}

export function MainPanels() {
  const activeSection = useUiStore((s) => s.activeSection)
  const selectedEndpointId = useEndpointStore((s) => s.selectedEndpointId)

  const showEndpointConfig = activeSection === 'endpoints' && selectedEndpointId

  return (
    <Group orientation="horizontal" className="flex-1">
      <Panel defaultSize={55} minSize={30}>
        <div className="h-full rounded-tl-lg border-l border-t border-border bg-bg-surface">
          <PanelPlaceholder name="Primary Panel" />
        </div>
      </Panel>
      <ResizeHandle orientation="horizontal" />
      <Panel defaultSize={45} minSize={25}>
        <Group orientation="vertical">
          <Panel defaultSize={60} minSize={20}>
            <div className="h-full border-t border-border bg-bg-surface">
              {showEndpointConfig ? <EndpointConfig /> : <PanelPlaceholder name="Inspector" />}
            </div>
          </Panel>
          <ResizeHandle orientation="vertical" />
          <Panel defaultSize={40} minSize={15}>
            <div className="h-full border-t border-border bg-bg-surface">
              <PanelPlaceholder name="Terminal" />
            </div>
          </Panel>
        </Group>
      </Panel>
    </Group>
  )
}
```

**Step 3: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 4: Commit**

```bash
git add src/features/endpoints/EndpointConfig.tsx src/features/endpoints/MockConfigPanel.tsx src/features/endpoints/ProxyConfigPanel.tsx src/features/endpoints/WebhookConfigPanel.tsx src/app/MainPanels.tsx
git commit -m "feat(endpoints): wire EndpointConfig into Inspector panel"
```

---

### Task 12: MockConfigPanel -- full implementation

**Files:**
- Modify: `src/features/endpoints/MockConfigPanel.tsx`

**Context:** Replace stub with full config form. Fields: response type, status code, headers, body (Monaco), delay, strict templates toggle. Variations and callbacks are complex -- render as read-only count badges for now with "Edit" buttons (full editors deferred to a follow-up).

**Auto-save pattern:** Use a local state copy. On change, update local state immediately. Debounce 1s, then call `updateEndpoint`. Show a dirty indicator when local differs from store.

**Step 1: Write the full implementation**

```tsx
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

  // Sync local state when endpoint changes (e.g., switching endpoints)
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
```

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/features/endpoints/MockConfigPanel.tsx
git commit -m "feat(endpoints): implement MockConfigPanel with auto-save"
```

---

### Task 13: ProxyConfigPanel -- full implementation

**Files:**
- Modify: `src/features/endpoints/ProxyConfigPanel.tsx`

**Step 1: Write the full implementation**

```tsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { useEndpointStore } from '@/shared/stores'
import type { Endpoint, ProxyConfig, ProxyAuth, ProxyMode, MockSelection } from '@/shared/types'

const AUTH_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'bearer', label: 'Bearer Token' },
  { value: 'basic', label: 'Basic Auth' },
  { value: 'api_key', label: 'API Key' },
] as const

type AuthType = 'none' | 'bearer' | 'basic' | 'api_key'

function getAuthType(auth: ProxyAuth | null): AuthType {
  return auth?.type ?? 'none'
}

export function ProxyConfigPanel({ endpoint }: { endpoint: Endpoint }) {
  const updateEndpoint = useEndpointStore((s) => s.updateEndpoint)
  const config = endpoint.config as ProxyConfig

  const [local, setLocal] = useState(config)
  const [dirty, setDirty] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setLocal(endpoint.config as ProxyConfig)
    setDirty(false)
  }, [endpoint.id, endpoint.config])

  const save = useCallback(
    (updated: ProxyConfig) => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        updateEndpoint(endpoint.id, { config: updated })
        setDirty(false)
      }, 1000)
    },
    [endpoint.id, updateEndpoint]
  )

  const update = (patch: Partial<ProxyConfig>) => {
    const updated = { ...local, ...patch }
    setLocal(updated)
    setDirty(true)
    save(updated)
  }

  const authType = getAuthType(local.auth)

  const setAuthType = (type: AuthType) => {
    let auth: ProxyAuth | null = null
    switch (type) {
      case 'bearer':
        auth = { type: 'bearer', token: '' }
        break
      case 'basic':
        auth = { type: 'basic', username: '', password: '' }
        break
      case 'api_key':
        auth = { type: 'api_key', header_name: 'X-API-Key', token: '' }
        break
    }
    update({ auth })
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
          <Label>Target URL</Label>
          <Input
            value={local.target_url}
            onChange={(e) => update({ target_url: e.target.value })}
            placeholder="https://api.example.com"
          />
        </div>

        <div className="flex gap-4">
          <div className="space-y-2 flex-1">
            <Label>Mode</Label>
            <Select
              value={local.mode}
              onValueChange={(v) => update({ mode: v as ProxyMode })}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="live">Live</SelectItem>
                <SelectItem value="mock">Mock (Replay)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 w-28">
            <Label>Timeout (ms)</Label>
            <Input
              className="h-8 text-sm"
              type="number"
              min={0}
              value={local.timeout}
              onChange={(e) => update({ timeout: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Authentication</Label>
          <Select value={authType} onValueChange={(v) => setAuthType(v as AuthType)}>
            <SelectTrigger className="h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AUTH_TYPES.map((a) => (
                <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {local.auth?.type === 'bearer' && (
          <div className="space-y-2">
            <Label>Bearer Token</Label>
            <Input
              type="password"
              value={local.auth.token}
              onChange={(e) =>
                update({ auth: { type: 'bearer', token: e.target.value } })
              }
              placeholder="Token"
            />
          </div>
        )}

        {local.auth?.type === 'basic' && (
          <div className="flex gap-2">
            <div className="space-y-2 flex-1">
              <Label>Username</Label>
              <Input
                value={local.auth.username}
                onChange={(e) =>
                  update({
                    auth: { type: 'basic', username: e.target.value, password: (local.auth as { type: 'basic'; username: string; password: string }).password },
                  })
                }
              />
            </div>
            <div className="space-y-2 flex-1">
              <Label>Password</Label>
              <Input
                type="password"
                value={local.auth.password}
                onChange={(e) =>
                  update({
                    auth: { type: 'basic', username: (local.auth as { type: 'basic'; username: string; password: string }).username, password: e.target.value },
                  })
                }
              />
            </div>
          </div>
        )}

        {local.auth?.type === 'api_key' && (
          <div className="flex gap-2">
            <div className="space-y-2 flex-1">
              <Label>Header Name</Label>
              <Input
                value={local.auth.header_name}
                onChange={(e) =>
                  update({
                    auth: { type: 'api_key', header_name: e.target.value, token: (local.auth as { type: 'api_key'; header_name: string; token: string }).token },
                  })
                }
              />
            </div>
            <div className="space-y-2 flex-1">
              <Label>API Key</Label>
              <Input
                type="password"
                value={local.auth.token}
                onChange={(e) =>
                  update({
                    auth: { type: 'api_key', header_name: (local.auth as { type: 'api_key'; header_name: string; token: string }).header_name, token: e.target.value },
                  })
                }
              />
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label>Path Rewrite</Label>
          <Input
            value={local.path_rewrite ?? ''}
            onChange={(e) =>
              update({ path_rewrite: e.target.value || null })
            }
            placeholder="/api/v2 (optional)"
          />
        </div>

        <div className="flex gap-4">
          <ToggleRow
            label="Record Responses"
            checked={local.record_responses}
            onChange={(v) => update({ record_responses: v })}
          />
          <ToggleRow
            label="Change Origin"
            checked={local.change_origin}
            onChange={(v) => update({ change_origin: v })}
          />
          <ToggleRow
            label="Follow Redirects"
            checked={local.follow_redirects}
            onChange={(v) => update({ follow_redirects: v })}
          />
        </div>

        {local.mode === 'mock' && (
          <div className="space-y-2">
            <Label>Mock Selection</Label>
            <Select
              value={local.mock_selection}
              onValueChange={(v) => update({ mock_selection: v as MockSelection })}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="most_recent">Most Recent</SelectItem>
                <SelectItem value="random">Random</SelectItem>
                <SelectItem value="sequential">Sequential</SelectItem>
                <SelectItem value="match_field">Match Field</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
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
```

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/features/endpoints/ProxyConfigPanel.tsx
git commit -m "feat(endpoints): implement ProxyConfigPanel with auth and auto-save"
```

---

### Task 14: WebhookConfigPanel -- full implementation

**Files:**
- Modify: `src/features/endpoints/WebhookConfigPanel.tsx`

**Step 1: Write the full implementation**

```tsx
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
```

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/features/endpoints/WebhookConfigPanel.tsx
git commit -m "feat(endpoints): implement WebhookConfigPanel with auto-save"
```

---

### Task 15: Final verification and design doc commit

**Step 1: Run all tests**

Run: `pnpm vitest run`
Expected: All tests pass

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 3: Commit design doc and implementation plan**

```bash
git add docs/plans/2026-02-20-endpoints-design.md docs/plans/2026-02-20-endpoints-implementation.md
git commit -m "docs: add Phase 3 endpoints design and implementation plan"
```

---

## Summary

| Task | Description | Files |
|-|-|-|
| 1 | Install deps + shadcn | package.json, 4 shadcn files |
| 2 | Store tests (red) | endpointStore.test.ts |
| 3 | Store implementation (green) | endpointStore.ts, index.ts |
| 4 | Wire app init | useAppInit.ts |
| 5 | EndpointItem | EndpointItem.tsx |
| 6 | EndpointGroup | EndpointGroup.tsx |
| 7 | EndpointSidebar + wiring | EndpointSidebar.tsx, Sidebar.tsx, CreateEndpointDialog.tsx (stub) |
| 8 | HeadersEditor | HeadersEditor.tsx |
| 9 | MonacoBodyEditor | MonacoBodyEditor.tsx |
| 10 | CreateEndpointDialog (full) | CreateEndpointDialog.tsx |
| 11 | EndpointConfig + Inspector wiring | EndpointConfig.tsx, 3 panel stubs, MainPanels.tsx |
| 12 | MockConfigPanel | MockConfigPanel.tsx |
| 13 | ProxyConfigPanel | ProxyConfigPanel.tsx |
| 14 | WebhookConfigPanel | WebhookConfigPanel.tsx |
| 15 | Final verification | docs/ |
