# Flows Page Layout Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Add a three-panel layout to the Flows page — flow list (main), node inspector, and a full-width flow editor canvas between the top row and terminal.

**Architecture:** Conditional panel injection in `MainPanels.tsx`. When `activeSection === 'flows'`, the vertical `ResizablePanelGroup` renders 3 panels (top row 20%, flow editor 50%, terminal 30%) instead of 2. `selectedNodeId` added to `flowStore` connects canvas selection to the inspector. Two new components: `FlowListView` (main panel) and `FlowNodeInspector` (inspector panel).

**Tech Stack:** React 19, Zustand 5, react-resizable-panels, @xyflow/react, shadcn/ui, Tailwind CSS 4, Vitest

---

### Task 1: Add `selectedNodeId` to flowStore

**Files:**
- Modify: `src/shared/stores/flowStore.ts`
- Test: `src/shared/stores/__tests__/flowStore.test.ts`

**Step 1: Write the failing test**

Create `src/shared/stores/__tests__/flowStore.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useFlowStore } from '../flowStore'

// Mock tauri IPC
vi.mock('@/services/tauri', () => ({
  flowCommands: {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
}))

describe('flowStore selectedNodeId', () => {
  beforeEach(() => {
    useFlowStore.setState({
      flows: [],
      activeFlowId: null,
      selectedNodeId: null,
      loading: false,
    })
  })

  it('starts with selectedNodeId as null', () => {
    expect(useFlowStore.getState().selectedNodeId).toBe(null)
  })

  it('sets selectedNodeId', () => {
    useFlowStore.getState().setSelectedNode('node-1')
    expect(useFlowStore.getState().selectedNodeId).toBe('node-1')
  })

  it('clears selectedNodeId', () => {
    useFlowStore.getState().setSelectedNode('node-1')
    useFlowStore.getState().setSelectedNode(null)
    expect(useFlowStore.getState().selectedNodeId).toBe(null)
  })

  it('resets selectedNodeId when active flow changes', () => {
    useFlowStore.getState().setSelectedNode('node-1')
    useFlowStore.getState().setActive('flow-2')
    expect(useFlowStore.getState().selectedNodeId).toBe(null)
  })
})
```

**Step 2: Run test to verify it fails**

Run: `pnpm test src/shared/stores/__tests__/flowStore.test.ts`
Expected: FAIL — `selectedNodeId` and `setSelectedNode` don't exist yet

**Step 3: Write minimal implementation**

In `src/shared/stores/flowStore.ts`, add `selectedNodeId` to state and `setSelectedNode` method. Update `setActive` to clear selection:

```ts
interface FlowState {
  flows: Flow[]
  activeFlowId: string | null
  selectedNodeId: string | null       // ADD
  loading: boolean
  load: (projectId: string) => Promise<void>
  create: (data: NewFlow) => Promise<Flow>
  update: (id: string, data: UpdateFlowData) => Promise<void>
  delete: (id: string) => Promise<void>
  setActive: (id: string | null) => void
  setSelectedNode: (id: string | null) => void  // ADD
  toggleEnabled: (id: string) => Promise<void>
}
```

In the store creation, add:
- `selectedNodeId: null,` to initial state
- `setSelectedNode: (id) => set({ selectedNodeId: id }),`
- Update `setActive` to: `set({ activeFlowId: id, selectedNodeId: null })`

**Step 4: Run test to verify it passes**

Run: `pnpm test src/shared/stores/__tests__/flowStore.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/shared/stores/flowStore.ts src/shared/stores/__tests__/flowStore.test.ts
git commit -m "feat(flows): add selectedNodeId to flowStore"
```

---

### Task 2: Create FlowListView component

**Files:**
- Create: `src/features/flows/FlowListView.tsx`
- Test: `src/features/flows/__tests__/FlowListView.test.tsx`

**Step 1: Write the failing test**

Create `src/features/flows/__tests__/FlowListView.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FlowListView } from '../FlowListView'
import { useFlowStore } from '@/shared/stores/flowStore'
import { useProjectStore } from '@/shared/stores'

vi.mock('@/services/tauri', () => ({
  flowCommands: {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
}))

vi.mock('@/shared/stores', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/stores')>()
  return { ...actual }
})

const MOCK_FLOWS = [
  {
    id: 'f1',
    project_id: 'p1',
    name: 'Login Flow',
    description: 'User login',
    nodes: [{ id: 'n1', node_type: 'trigger' as const, config: { type: 'trigger' as const, method: 'POST', path: '/login' } }],
    edges: [],
    enabled: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'f2',
    project_id: 'p1',
    name: 'Health Check',
    description: '',
    nodes: [],
    edges: [],
    enabled: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

describe('FlowListView', () => {
  beforeEach(() => {
    useFlowStore.setState({ flows: MOCK_FLOWS, activeFlowId: null, selectedNodeId: null, loading: false })
    useProjectStore.setState({ activeProject: { id: 'p1', name: 'Test', port: 3000, created_at: '', updated_at: '' } as any })
  })

  it('renders flow names', () => {
    render(<FlowListView />)
    expect(screen.getByText('Login Flow')).toBeInTheDocument()
    expect(screen.getByText('Health Check')).toBeInTheDocument()
  })

  it('filters flows by search', async () => {
    render(<FlowListView />)
    const input = screen.getByPlaceholderText('Search flows...')
    await userEvent.type(input, 'login')
    expect(screen.getByText('Login Flow')).toBeInTheDocument()
    expect(screen.queryByText('Health Check')).not.toBeInTheDocument()
  })

  it('calls setActive when a flow is clicked', async () => {
    render(<FlowListView />)
    await userEvent.click(screen.getByText('Login Flow'))
    expect(useFlowStore.getState().activeFlowId).toBe('f1')
  })

  it('shows node count per flow', () => {
    render(<FlowListView />)
    expect(screen.getByText('1 node')).toBeInTheDocument()
    expect(screen.getByText('0 nodes')).toBeInTheDocument()
  })
})
```

**Step 2: Run test to verify it fails**

Run: `pnpm test src/features/flows/__tests__/FlowListView.test.tsx`
Expected: FAIL — module not found

**Step 3: Write minimal implementation**

Create `src/features/flows/FlowListView.tsx`:

```tsx
import { useState, useMemo } from 'react'
import { Plus, Search, Workflow } from 'lucide-react'
import { Input } from '@/shared/components/ui/input'
import { Button } from '@/shared/components/ui/button'
import { useFlowStore } from '@/shared/stores/flowStore'
import { useProjectStore } from '@/shared/stores'
import { cn } from '@/shared/lib/utils'

export function FlowListView() {
  const flows = useFlowStore((s) => s.flows)
  const activeFlowId = useFlowStore((s) => s.activeFlowId)
  const setActive = useFlowStore((s) => s.setActive)
  const activeProject = useProjectStore((s) => s.activeProject)
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    if (!search) return flows
    const q = search.toLowerCase()
    return flows.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q),
    )
  }, [flows, search])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 px-2 py-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-3" />
          <Input
            className="h-7 pl-7 text-xs"
            placeholder="Search flows..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          disabled={!activeProject}
          aria-label="Create flow"
        >
          <Plus size={16} />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-1">
        {filtered.length > 0 ? (
          filtered.map((flow) => (
            <button
              key={flow.id}
              type="button"
              onClick={() => setActive(flow.id)}
              className={cn(
                'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                'hover:bg-bg-hover',
                activeFlowId === flow.id && 'bg-bg-hover text-text-0',
              )}
            >
              <Workflow size={14} className="shrink-0 text-text-3" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-text-0">
                  {flow.name}
                </div>
                <div className="text-[12px] text-text-3">
                  {flow.nodes.length === 1 ? '1 node' : `${flow.nodes.length} nodes`}
                  {!flow.enabled && ' · disabled'}
                </div>
              </div>
            </button>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <p className="text-sm text-text-2">
              {search ? 'No matching flows' : 'No flows yet'}
            </p>
            {!search && (
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                disabled={!activeProject}
              >
                <Plus size={14} className="mr-1" />
                Create flow
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
```

**Step 4: Run test to verify it passes**

Run: `pnpm test src/features/flows/__tests__/FlowListView.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/features/flows/FlowListView.tsx src/features/flows/__tests__/FlowListView.test.tsx
git commit -m "feat(flows): add FlowListView component"
```

---

### Task 3: Create FlowNodeInspector component

**Files:**
- Create: `src/features/flows/FlowNodeInspector.tsx`
- Test: `src/features/flows/__tests__/FlowNodeInspector.test.tsx`

**Step 1: Write the failing test**

Create `src/features/flows/__tests__/FlowNodeInspector.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FlowNodeInspector } from '../FlowNodeInspector'
import { useFlowStore } from '@/shared/stores/flowStore'

vi.mock('@/services/tauri', () => ({
  flowCommands: {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
}))

const MOCK_FLOW = {
  id: 'f1',
  project_id: 'p1',
  name: 'Login Flow',
  description: 'Handles login requests',
  nodes: [
    { id: 'n1', node_type: 'trigger' as const, config: { type: 'trigger' as const, method: 'POST', path: '/login' } },
    { id: 'n2', node_type: 'response' as const, config: { type: 'response' as const, status_code: 200, headers: null, body: null, delay_ms: null } },
  ],
  edges: [],
  enabled: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('FlowNodeInspector', () => {
  beforeEach(() => {
    useFlowStore.setState({ flows: [MOCK_FLOW], activeFlowId: 'f1', selectedNodeId: null, loading: false })
  })

  it('shows flow-level info when no node selected', () => {
    render(<FlowNodeInspector />)
    expect(screen.getByText('Login Flow')).toBeInTheDocument()
    expect(screen.getByText('Handles login requests')).toBeInTheDocument()
  })

  it('shows empty state when no flow active', () => {
    useFlowStore.setState({ activeFlowId: null })
    render(<FlowNodeInspector />)
    expect(screen.getByText('Select a flow to view details')).toBeInTheDocument()
  })

  it('shows trigger node config when node selected', () => {
    useFlowStore.setState({ selectedNodeId: 'n1' })
    render(<FlowNodeInspector />)
    expect(screen.getByText('Trigger')).toBeInTheDocument()
    expect(screen.getByText('POST')).toBeInTheDocument()
    expect(screen.getByText('/login')).toBeInTheDocument()
  })

  it('shows response node config when node selected', () => {
    useFlowStore.setState({ selectedNodeId: 'n2' })
    render(<FlowNodeInspector />)
    expect(screen.getByText('Response')).toBeInTheDocument()
    expect(screen.getByText('200')).toBeInTheDocument()
  })
})
```

**Step 2: Run test to verify it fails**

Run: `pnpm test src/features/flows/__tests__/FlowNodeInspector.test.tsx`
Expected: FAIL — module not found

**Step 3: Write minimal implementation**

Create `src/features/flows/FlowNodeInspector.tsx`:

```tsx
import { useFlowStore } from '@/shared/stores/flowStore'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import type { FlowNodeConfig } from '@/shared/types'
import { Zap, Send, GitBranch, Play } from 'lucide-react'

export function FlowNodeInspector() {
  const flows = useFlowStore((s) => s.flows)
  const activeFlowId = useFlowStore((s) => s.activeFlowId)
  const selectedNodeId = useFlowStore((s) => s.selectedNodeId)
  const activeFlow = flows.find((f) => f.id === activeFlowId)

  if (!activeFlow) {
    return <DetailEmptyState message="Select a flow to view details" />
  }

  const selectedNode = selectedNodeId
    ? activeFlow.nodes.find((n) => n.id === selectedNodeId)
    : null

  if (!selectedNode) {
    return <FlowInfo name={activeFlow.name} description={activeFlow.description} enabled={activeFlow.enabled} />
  }

  return <NodeConfig config={selectedNode.config} />
}

function FlowInfo({ name, description, enabled }: { name: string; description: string; enabled: boolean }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div>
        <div className="text-[13px] font-semibold text-text-0">{name}</div>
        {description && <div className="mt-1 text-[12px] text-text-2">{description}</div>}
      </div>
      <div className="flex items-center gap-2 text-[12px] text-text-2">
        <span className={enabled ? 'text-green-500' : 'text-text-3'}>
          {enabled ? 'Enabled' : 'Disabled'}
        </span>
      </div>
    </div>
  )
}

function NodeConfig({ config }: { config: FlowNodeConfig }) {
  switch (config.type) {
    case 'trigger':
      return (
        <ConfigSection icon={<Zap size={14} />} title="Trigger">
          <ConfigRow label="Method" value={config.method} />
          <ConfigRow label="Path" value={config.path} />
        </ConfigSection>
      )
    case 'response':
      return (
        <ConfigSection icon={<Send size={14} />} title="Response">
          <ConfigRow label="Status" value={String(config.status_code)} />
          {config.headers && <ConfigRow label="Headers" value={JSON.stringify(config.headers)} />}
          {config.body && <ConfigRow label="Body" value={config.body} />}
          {config.delay_ms != null && <ConfigRow label="Delay" value={`${config.delay_ms}ms`} />}
        </ConfigSection>
      )
    case 'branch':
      return (
        <ConfigSection icon={<GitBranch size={14} />} title="Branch">
          {config.variations.length === 0 && (
            <div className="text-[12px] text-text-3">No variations</div>
          )}
          {config.variations.map((v) => (
            <ConfigRow key={v.id} label={v.label} value={`${v.weight}%`} />
          ))}
        </ConfigSection>
      )
    case 'action':
      return (
        <ConfigSection icon={<Play size={14} />} title="Action">
          <ConfigRow label="Target" value={config.target_url ?? '—'} />
          {config.delay_ms != null && <ConfigRow label="Delay" value={`${config.delay_ms}ms`} />}
        </ConfigSection>
      )
  }
}

function ConfigSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2">
        <span className="text-text-2">{icon}</span>
        <span className="text-[13px] font-semibold text-text-0">{title}</span>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  )
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[12px]">
      <span className="text-text-2">{label}</span>
      <span className="font-mono text-text-0">{value}</span>
    </div>
  )
}
```

**Step 4: Run test to verify it passes**

Run: `pnpm test src/features/flows/__tests__/FlowNodeInspector.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/features/flows/FlowNodeInspector.tsx src/features/flows/__tests__/FlowNodeInspector.test.tsx
git commit -m "feat(flows): add FlowNodeInspector component"
```

---

### Task 4: Wire FlowListView and FlowNodeInspector into MainPanels

**Files:**
- Modify: `src/app/MainPanels.tsx`
- Modify: `src/features/inspector/InspectorPanel.tsx`

**Step 1: Update MainViewContent to render FlowListView**

In `src/app/MainPanels.tsx`, add the import at the top:

```ts
import { FlowListView } from '@/features/flows/FlowListView'
```

In `MainViewContent()`, replace the fallback that shows "Flows" placeholder with:

```tsx
if (activeSection === 'flows') {
  return <FlowListView />
}
```

Insert this before the final `return` fallback block at the end of the function.

**Step 2: Update InspectorPanel to render FlowNodeInspector**

In `src/features/inspector/InspectorPanel.tsx`, add the import:

```ts
import { FlowNodeInspector } from '@/features/flows/FlowNodeInspector'
```

Add before the final `return <DetailEmptyState ... />`:

```tsx
if (activeSection === 'flows') {
  return <FlowNodeInspector />
}
```

**Step 3: Run tests**

Run: `pnpm test`
Expected: All existing tests still pass

**Step 4: Commit**

```bash
git add src/app/MainPanels.tsx src/features/inspector/InspectorPanel.tsx
git commit -m "feat(flows): wire FlowListView and FlowNodeInspector into panels"
```

---

### Task 5: Add conditional flow editor panel to MainPanels layout

**Files:**
- Modify: `src/app/MainPanels.tsx`

**Step 1: Add FlowEditor import**

```ts
import { FlowEditor } from '@/features/flows/FlowEditor'
```

**Step 2: Update the MainPanels component**

In the `MainPanels` component, add flow panel visibility logic after the existing panel checks:

```ts
const flowMode = panels.flow.mode
const showFlow = flowMode === 'normal' && activeSection === 'flows'
```

**Step 3: Update the layout rendering**

Replace the existing content inside `<div className="relative min-h-0 flex-1">` with conditional logic. When `showFlow` is true, render the 3-panel layout. The key change is the `showTopRow && showTerminal` branch — when flows is active AND the flow panel is visible, insert a flow editor panel between top row and terminal.

The full replacement for the panel area:

```tsx
{showTopRow && showFlow && showTerminal ? (
  // Flows: 3-panel vertical layout
  <ResizablePanelGroup orientation="vertical">
    <ResizablePanel defaultSize={20} minSize={10}>
      <TopRow showMain={showMain} showInspector={showInspector} />
    </ResizablePanel>
    <ResizableHandle />
    <ResizablePanel defaultSize={50} minSize={15}>
      <PanelWrapper id="flow" title="Flow Editor">
        <FlowEditor />
      </PanelWrapper>
    </ResizablePanel>
    <ResizableHandle />
    <ResizablePanel defaultSize={30} minSize={10}>
      <PanelWrapper id="terminal" title="Terminal">
        <TerminalPanel />
      </PanelWrapper>
    </ResizablePanel>
  </ResizablePanelGroup>
) : showTopRow && showFlow ? (
  // Flows without terminal
  <ResizablePanelGroup orientation="vertical">
    <ResizablePanel defaultSize={30} minSize={10}>
      <TopRow showMain={showMain} showInspector={showInspector} />
    </ResizablePanel>
    <ResizableHandle />
    <ResizablePanel defaultSize={70} minSize={15}>
      <PanelWrapper id="flow" title="Flow Editor">
        <FlowEditor />
      </PanelWrapper>
    </ResizablePanel>
  </ResizablePanelGroup>
) : showFlow && showTerminal ? (
  // Flow editor + terminal only (top row minimized)
  <ResizablePanelGroup orientation="vertical">
    <ResizablePanel defaultSize={65} minSize={15}>
      <PanelWrapper id="flow" title="Flow Editor">
        <FlowEditor />
      </PanelWrapper>
    </ResizablePanel>
    <ResizableHandle />
    <ResizablePanel defaultSize={35} minSize={10}>
      <PanelWrapper id="terminal" title="Terminal">
        <TerminalPanel />
      </PanelWrapper>
    </ResizablePanel>
  </ResizablePanelGroup>
) : showFlow ? (
  // Flow editor only
  <PanelWrapper id="flow" title="Flow Editor">
    <FlowEditor />
  </PanelWrapper>
) : showTopRow && showTerminal ? (
  // Original: top row + terminal
  <ResizablePanelGroup orientation="vertical">
    <ResizablePanel defaultSize={65} minSize={20}>
      <TopRow showMain={showMain} showInspector={showInspector} />
    </ResizablePanel>
    <ResizableHandle />
    <ResizablePanel defaultSize={35} minSize={10}>
      <PanelWrapper id="terminal" title="Terminal">
        <TerminalPanel />
      </PanelWrapper>
    </ResizablePanel>
  </ResizablePanelGroup>
) : showTopRow ? (
  <TopRow showMain={showMain} showInspector={showInspector} />
) : showTerminal ? (
  <PanelWrapper id="terminal" title="Terminal">
    <TerminalPanel />
  </PanelWrapper>
) : null}
```

**Step 4: Run tests and verify build**

Run: `pnpm test && pnpm build`
Expected: All tests pass, build succeeds

**Step 5: Commit**

```bash
git add src/app/MainPanels.tsx
git commit -m "feat(flows): add conditional flow editor panel to layout"
```

---

### Task 6: Wire node selection from FlowEditor to flowStore

**Files:**
- Modify: `src/features/flows/FlowEditor.tsx`

**Step 1: Add onNodeClick handler**

In `FlowEditorInner`, add the `setSelectedNode` call from the store and an `onNodeClick` handler:

```ts
const setSelectedNode = useFlowStore((s) => s.setSelectedNode)

const onNodeClick = useCallback(
  (_event: React.MouseEvent, node: Node<XyNodeData>) => {
    setSelectedNode(node.id)
  },
  [setSelectedNode],
)
```

Also add a `onPaneClick` handler to deselect when clicking the canvas background:

```ts
const onPaneClick = useCallback(() => {
  setSelectedNode(null)
}, [setSelectedNode])
```

**Step 2: Pass handlers to ReactFlow**

Add `onNodeClick={onNodeClick}` and `onPaneClick={onPaneClick}` props to the `<ReactFlow>` component.

**Step 3: Run tests**

Run: `pnpm test`
Expected: All tests pass

**Step 4: Commit**

```bash
git add src/features/flows/FlowEditor.tsx
git commit -m "feat(flows): wire node selection to flowStore from canvas"
```

---

### Task 7: Verify full integration

**Step 1: Run full test suite**

Run: `pnpm test`
Expected: All tests pass

**Step 2: Run build**

Run: `pnpm build`
Expected: Build succeeds with no errors

**Step 3: Commit (if any fixes needed)**

If any adjustments were needed, commit them:

```bash
git add -A
git commit -m "fix(flows): address integration issues"
```
