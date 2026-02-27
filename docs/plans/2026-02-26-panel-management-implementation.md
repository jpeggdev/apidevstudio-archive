# Panel Management + Layout Redesign Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Redesign the app shell -- merge activity rail into sidebar, move terminal to full-width bottom, add minimize/maximize/detach controls to all panels.

**Architecture:** Single unified sidebar replaces ActivityRail + ContentSidebar. MainPanels switches to vertical split (top row: main+inspector, bottom row: terminal). PanelWrapper provides standardized header with controls. Panel state lives in uiStore. Detached panels use react-rnd for drag/resize overlay.

**Tech Stack:** React 19, Zustand 5, react-resizable-panels v4, react-rnd (new), Radix Collapsible (existing), Tailwind CSS 4, lucide-react

---

### Task 1: Install react-rnd

**Files:**
- Modify: `package.json`

**Step 1: Add dependency**

Run: `pnpm add react-rnd`

**Step 2: Verify install**

Run: `pnpm build`
Expected: Build succeeds, no errors

**Step 3: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore: add react-rnd for detachable panels"
```

---

### Task 2: Add panel state to uiStore

**Files:**
- Modify: `src/shared/stores/uiStore.ts`
- Modify: `src/shared/stores/index.ts` (export new types)
- Test: `src/shared/stores/__tests__/uiStore.test.ts`

**Step 1: Write failing tests**

Create `src/shared/stores/__tests__/uiStore.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { useUiStore } from '../uiStore'

describe('uiStore panel state', () => {
  beforeEach(() => {
    // Reset store between tests
    useUiStore.setState({
      panels: {
        main: { mode: 'normal' },
        inspector: { mode: 'normal' },
        terminal: { mode: 'normal' },
        flow: { mode: 'normal' },
      },
    })
  })

  it('minimizes a panel', () => {
    useUiStore.getState().minimizePanel('inspector')
    expect(useUiStore.getState().panels.inspector.mode).toBe('minimized')
  })

  it('maximizes a panel and auto-restores other maximized panel', () => {
    useUiStore.getState().maximizePanel('inspector')
    expect(useUiStore.getState().panels.inspector.mode).toBe('maximized')

    useUiStore.getState().maximizePanel('terminal')
    expect(useUiStore.getState().panels.terminal.mode).toBe('maximized')
    expect(useUiStore.getState().panels.inspector.mode).toBe('normal')
  })

  it('toggleMaximize restores if already maximized', () => {
    useUiStore.getState().toggleMaximize('main')
    expect(useUiStore.getState().panels.main.mode).toBe('maximized')

    useUiStore.getState().toggleMaximize('main')
    expect(useUiStore.getState().panels.main.mode).toBe('normal')
  })

  it('detaches a panel with default rect', () => {
    useUiStore.getState().detachPanel('terminal')
    const panel = useUiStore.getState().panels.terminal
    expect(panel.mode).toBe('detached')
    expect(panel.detachedRect).toBeDefined()
  })

  it('restores a panel to normal', () => {
    useUiStore.getState().minimizePanel('inspector')
    useUiStore.getState().restorePanel('inspector')
    expect(useUiStore.getState().panels.inspector.mode).toBe('normal')
  })

  it('updates detached rect', () => {
    useUiStore.getState().detachPanel('terminal')
    useUiStore.getState().updateDetachedRect('terminal', { x: 100, y: 50, width: 600, height: 400 })
    expect(useUiStore.getState().panels.terminal.detachedRect).toEqual({ x: 100, y: 50, width: 600, height: 400 })
  })
})
```

**Step 2: Run tests to verify they fail**

Run: `pnpm test -- src/shared/stores/__tests__/uiStore.test.ts`
Expected: FAIL -- `panels` property and panel actions don't exist yet

**Step 3: Implement panel state in uiStore**

Modify `src/shared/stores/uiStore.ts`. Add the following types and state:

```typescript
import { create } from 'zustand'

export type SidebarSection = 'feed' | 'endpoints' | 'recordings' | 'flows' | 'environments' | 'import-export' | 'tunnel' | 'settings'

export type PanelId = 'main' | 'inspector' | 'terminal' | 'flow'

export type PanelMode = 'normal' | 'minimized' | 'maximized' | 'detached'

export interface DetachedRect {
  x: number
  y: number
  width: number
  height: number
}

export interface PanelState {
  mode: PanelMode
  detachedRect?: DetachedRect
}

const DEFAULT_PANELS: Record<PanelId, PanelState> = {
  main: { mode: 'normal' },
  inspector: { mode: 'normal' },
  terminal: { mode: 'normal' },
  flow: { mode: 'normal' },
}

const DEFAULT_DETACHED_RECT: DetachedRect = { x: 100, y: 100, width: 600, height: 400 }

interface UiState {
  activeSection: SidebarSection
  sidebarCollapsed: boolean
  panels: Record<PanelId, PanelState>
  setActiveSection: (section: SidebarSection) => void
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  minimizePanel: (id: PanelId) => void
  maximizePanel: (id: PanelId) => void
  toggleMaximize: (id: PanelId) => void
  detachPanel: (id: PanelId) => void
  restorePanel: (id: PanelId) => void
  updateDetachedRect: (id: PanelId, rect: DetachedRect) => void
}

export const useUiStore = create<UiState>((set) => ({
  activeSection: 'endpoints',
  sidebarCollapsed: false,
  panels: { ...DEFAULT_PANELS },
  setActiveSection: (section) => set({ activeSection: section, sidebarCollapsed: false }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  minimizePanel: (id) =>
    set((s) => ({
      panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'minimized' } },
    })),
  maximizePanel: (id) =>
    set((s) => {
      const panels = { ...s.panels }
      // Auto-restore any other maximized panel
      for (const key of Object.keys(panels) as PanelId[]) {
        if (panels[key].mode === 'maximized') {
          panels[key] = { ...panels[key], mode: 'normal' }
        }
      }
      panels[id] = { ...panels[id], mode: 'maximized' }
      return { panels }
    }),
  toggleMaximize: (id) =>
    set((s) => {
      if (s.panels[id].mode === 'maximized') {
        return { panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'normal' } } }
      }
      const panels = { ...s.panels }
      for (const key of Object.keys(panels) as PanelId[]) {
        if (panels[key].mode === 'maximized') {
          panels[key] = { ...panels[key], mode: 'normal' }
        }
      }
      panels[id] = { ...panels[id], mode: 'maximized' }
      return { panels }
    }),
  detachPanel: (id) =>
    set((s) => ({
      panels: {
        ...s.panels,
        [id]: { mode: 'detached', detachedRect: s.panels[id].detachedRect ?? DEFAULT_DETACHED_RECT },
      },
    })),
  restorePanel: (id) =>
    set((s) => ({
      panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'normal' } },
    })),
  updateDetachedRect: (id, rect) =>
    set((s) => ({
      panels: { ...s.panels, [id]: { ...s.panels[id], detachedRect: rect } },
    })),
}))
```

**Step 4: Update exports in `src/shared/stores/index.ts`**

Add to existing exports:

```typescript
export type { PanelId, PanelMode, PanelState, DetachedRect } from './uiStore'
```

**Step 5: Run tests to verify they pass**

Run: `pnpm test -- src/shared/stores/__tests__/uiStore.test.ts`
Expected: All 6 tests PASS

**Step 6: Commit**

```bash
git add src/shared/stores/uiStore.ts src/shared/stores/index.ts src/shared/stores/__tests__/uiStore.test.ts
git commit -m "feat: add panel state management to uiStore"
```

---

### Task 3: Create PanelWrapper component

**Files:**
- Create: `src/shared/components/PanelWrapper.tsx`

**Step 1: Create PanelWrapper**

```tsx
import type { ReactNode } from 'react'
import { Minus, Maximize2, Minimize2, ExternalLink, PanelTopClose } from 'lucide-react'
import { useUiStore } from '@/shared/stores'
import type { PanelId } from '@/shared/stores'

interface PanelWrapperProps {
  id: PanelId
  title: string
  icon?: ReactNode
  actions?: ReactNode
  children: ReactNode
}

const btnClass = 'flex h-6 w-6 items-center justify-center rounded-md text-text-2 hover:bg-bg-hover hover:text-text-0'

export function PanelWrapper({ id, title, icon, actions, children }: PanelWrapperProps) {
  const mode = useUiStore((s) => s.panels[id].mode)
  const minimizePanel = useUiStore((s) => s.minimizePanel)
  const toggleMaximize = useUiStore((s) => s.toggleMaximize)
  const detachPanel = useUiStore((s) => s.detachPanel)
  const restorePanel = useUiStore((s) => s.restorePanel)

  const isDetached = mode === 'detached'
  const isMaximized = mode === 'maximized'

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-1.5">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-widest text-text-2">{title}</span>
        <div className="ml-auto flex items-center gap-0.5">
          {actions}
          <button type="button" aria-label="Minimize panel" className={btnClass} onClick={() => minimizePanel(id)}>
            <Minus size={14} />
          </button>
          <button type="button" aria-label={isMaximized ? 'Restore panel' : 'Maximize panel'} className={btnClass} onClick={() => toggleMaximize(id)}>
            {isMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          {isDetached ? (
            <button type="button" aria-label="Dock panel" className={btnClass} onClick={() => restorePanel(id)}>
              <PanelTopClose size={14} />
            </button>
          ) : (
            <button type="button" aria-label="Detach panel" className={btnClass} onClick={() => detachPanel(id)}>
              <ExternalLink size={14} />
            </button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}
```

**Step 2: Verify build**

Run: `pnpm build`
Expected: Build succeeds (PanelWrapper is not yet used anywhere)

**Step 3: Commit**

```bash
git add src/shared/components/PanelWrapper.tsx
git commit -m "feat: add PanelWrapper component with panel controls"
```

---

### Task 4: Rewrite sidebar -- unified Sidebar component

This replaces both `ActivityRail.tsx` and `ContentSidebar.tsx` with a single `Sidebar.tsx` that has expanded and collapsed states.

**Files:**
- Create: `src/app/Sidebar.tsx`
- Modify: `src/app/AppShell.tsx` (swap imports)

**Step 1: Create Sidebar component**

Create `src/app/Sidebar.tsx`:

```tsx
import { useState } from 'react'
import {
  Cable,
  Disc,
  GitBranch,
  Variable,
  ArrowDownUp,
  Settings,
  TrainFrontTunnelIcon,
  ChevronDown,
  ChevronRight,
  PanelLeft,
  Plus,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/components/ui/tooltip'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/shared/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'
import { useUiStore, useProjectStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'
import { EndpointSidebar } from '@/features/endpoints/EndpointSidebar'
import { CreateEndpointDialog } from '@/features/endpoints/CreateEndpointDialog'

interface NavItem {
  icon: LucideIcon
  section: SidebarSection
  label: string
}

const topSections: NavItem[] = [
  { icon: Cable, section: 'endpoints', label: 'Endpoints' },
  { icon: Disc, section: 'recordings', label: 'Recordings' },
  { icon: GitBranch, section: 'flows', label: 'Flows' },
  { icon: Variable, section: 'environments', label: 'Environments' },
  { icon: ArrowDownUp, section: 'import-export', label: 'Import / Export' },
]

const bottomSections: NavItem[] = [
  { icon: TrainFrontTunnelIcon, section: 'tunnel', label: 'Tunnel' },
  { icon: Settings, section: 'settings', label: 'Settings' },
]

function ProjectDropdown() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const projects = useProjectStore((s) => s.projects)
  const setActive = useProjectStore((s) => s.setActive)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-bg-hover"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              activeProject?.is_running ? 'bg-green-500' : 'bg-text-3'
            }`}
          />
          <span className="truncate font-medium">
            {activeProject?.name ?? 'No project'}
          </span>
          <ChevronDown size={14} className="ml-auto shrink-0 text-text-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[200px]">
        {projects.map((project) => (
          <DropdownMenuItem
            key={project.id}
            onClick={() => setActive(project.id)}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                project.is_running ? 'bg-green-500' : 'bg-text-3'
              }`}
            />
            <span className="truncate">{project.name}</span>
          </DropdownMenuItem>
        ))}
        {projects.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem
          onClick={() => {
            document.dispatchEvent(
              new CustomEvent('open-project-dialog', { detail: { mode: 'create' } })
            )
          }}
        >
          <Plus size={14} />
          <span>New Project</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SectionContent({ section, onCreateEndpoint }: { section: SidebarSection; onCreateEndpoint: () => void }) {
  if (section === 'endpoints') {
    return <EndpointSidebar onCreateClick={onCreateEndpoint} />
  }
  return null
}

function CollapsedRail() {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)

  const allItems = [...topSections, ...bottomSections]

  return (
    <nav className="flex w-12 shrink-0 flex-col items-center border-r border-border bg-bg-surface py-2">
      <div className="flex flex-col items-center gap-1">
        {topSections.map((item) => {
          const Icon = item.icon
          const isActive = activeSection === item.section
          return (
            <Tooltip key={item.section} delayDuration={300}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={item.label}
                  onClick={() => setActiveSection(item.section)}
                  className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                    isActive ? 'text-accent bg-accent-soft' : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
                  }`}
                >
                  <Icon size={18} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={8}>{item.label}</TooltipContent>
            </Tooltip>
          )
        })}
      </div>
      <div className="flex-1" />
      <div className="flex flex-col items-center gap-1">
        {bottomSections.map((item) => {
          const Icon = item.icon
          const isActive = activeSection === item.section
          return (
            <Tooltip key={item.section} delayDuration={300}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={item.label}
                  onClick={() => setActiveSection(item.section)}
                  className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                    isActive ? 'text-accent bg-accent-soft' : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
                  }`}
                >
                  <Icon size={18} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={8}>{item.label}</TooltipContent>
            </Tooltip>
          )
        })}
      </div>
    </nav>
  )
}

function ExpandedSidebar() {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  return (
    <div className="flex w-[220px] shrink-0 flex-col border-r border-border bg-bg-surface">
      <div className="flex items-center justify-between border-b border-border px-2 py-2">
        <ProjectDropdown />
        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={toggleSidebar}
          className="flex h-7 w-7 items-center justify-center rounded-md text-text-2 hover:bg-bg-hover hover:text-text-0"
        >
          <PanelLeft size={16} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        {topSections.map((item) => (
          <SidebarNavItem
            key={item.section}
            item={item}
            isActive={activeSection === item.section}
            onSelect={setActiveSection}
          >
            <SectionContent section={item.section} onCreateEndpoint={() => setCreateDialogOpen(true)} />
          </SidebarNavItem>
        ))}
        <div className="my-2 border-t border-border" />
        {bottomSections.map((item) => (
          <SidebarNavItem
            key={item.section}
            item={item}
            isActive={activeSection === item.section}
            onSelect={setActiveSection}
          />
        ))}
      </div>
      <CreateEndpointDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
    </div>
  )
}

function SidebarNavItem({
  item,
  isActive,
  onSelect,
  children,
}: {
  item: NavItem
  isActive: boolean
  onSelect: (section: SidebarSection) => void
  children?: React.ReactNode
}) {
  const Icon = item.icon
  const hasContent = !!children

  if (!hasContent) {
    return (
      <button
        type="button"
        onClick={() => onSelect(item.section)}
        className={`flex w-full items-center gap-2 px-3 py-1.5 text-[12px] transition-colors ${
          isActive ? 'text-accent bg-accent-soft/50' : 'text-text-1 hover:bg-bg-hover'
        }`}
      >
        <Icon size={16} />
        <span>{item.label}</span>
      </button>
    )
  }

  return (
    <Collapsible open={isActive} onOpenChange={(open) => { if (open) onSelect(item.section) }}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className={`flex w-full items-center gap-2 px-3 py-1.5 text-[12px] transition-colors ${
            isActive ? 'text-accent bg-accent-soft/50' : 'text-text-1 hover:bg-bg-hover'
          }`}
        >
          <Icon size={16} />
          <span>{item.label}</span>
          <span className="ml-auto">
            {isActive ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pb-1">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function Sidebar() {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)

  if (sidebarCollapsed) {
    return <CollapsedRail />
  }

  return <ExpandedSidebar />
}
```

**Step 2: Update AppShell to use Sidebar**

Modify `src/app/AppShell.tsx`:

Replace the ActivityRail and ContentSidebar imports and usage with:

```tsx
import { Titlebar } from './Titlebar'
import { Sidebar } from './Sidebar'
import { MainPanels } from './MainPanels'
import { StatusBar } from './StatusBar'
import { useProjectStore } from '@/shared/stores'
import { useStatePersistence } from '@/shared/hooks/useStatePersistence'

export function AppShell() {
  const activeProjectId = useProjectStore((s) => s.activeProject?.id ?? null)
  useStatePersistence(activeProjectId)

  return (
    <div className="flex h-screen flex-col bg-bg-base">
      <Titlebar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 min-w-0">
          <MainPanels />
        </main>
      </div>
      <StatusBar />
    </div>
  )
}
```

**Step 3: Verify build**

Run: `pnpm build`
Expected: Build succeeds. `ActivityRail.tsx` and `ContentSidebar.tsx` are now unused (don't delete yet -- verify first).

**Step 4: Commit**

```bash
git add src/app/Sidebar.tsx src/app/AppShell.tsx
git commit -m "feat: unify sidebar with collapsible nav sections"
```

---

### Task 5: Rewrite MainPanels layout

New layout: vertical split with top row (main view + inspector) and bottom row (terminal full width). Add panel state rendering with PanelWrapper, minimized tabs, and maximized mode.

**Files:**
- Modify: `src/app/MainPanels.tsx`

**Step 1: Rewrite MainPanels**

```tsx
import { useMemo } from 'react'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/shared/components/ui/resizable'
import { PanelWrapper } from '@/shared/components/PanelWrapper'
import { useUiStore, useEndpointStore } from '@/shared/stores'
import type { PanelId, PanelMode } from '@/shared/stores'
import { PanelLeft, TerminalSquare, LayoutDashboard, Search } from 'lucide-react'
import { EndpointConfig } from '@/features/endpoints/EndpointConfig'
import { RequestFeed } from '@/features/feed/RequestFeed'
import { InspectorPanel } from '@/features/inspector/InspectorPanel'
import { TerminalPanel } from '@/features/terminal/TerminalPanel'
import { UrlPill } from '@/shared/components/ui/url-pill'
import { ServerStatus } from '@/shared/components/ui/server-status'

const PANEL_LABELS: Record<PanelId, string> = {
  main: 'Main',
  inspector: 'Inspector',
  terminal: 'Terminal',
  flow: 'Flow',
}

function MinimizedTabs() {
  const panels = useUiStore((s) => s.panels)
  const restorePanel = useUiStore((s) => s.restorePanel)

  const minimized = (Object.entries(panels) as [PanelId, { mode: PanelMode }][])
    .filter(([, s]) => s.mode === 'minimized')
    .map(([id]) => id)

  if (minimized.length === 0) return null

  return (
    <div className="flex shrink-0 items-center gap-1 border-t border-border bg-bg-surface px-2 py-1">
      {minimized.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => restorePanel(id)}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-text-2 hover:bg-bg-hover hover:text-text-0"
        >
          <span>{PANEL_LABELS[id]}</span>
        </button>
      ))}
    </div>
  )
}

function MainViewContent() {
  const activeSection = useUiStore((s) => s.activeSection)
  const selectedEndpointId = useEndpointStore((s) => s.selectedEndpointId)

  if (activeSection === 'endpoints' && selectedEndpointId) {
    return <EndpointConfig />
  }

  if (activeSection === 'feed') {
    return <RequestFeed />
  }

  // Placeholder for other sections
  return (
    <div className="flex h-full items-center justify-center text-[12px] text-text-2">
      {activeSection} view
    </div>
  )
}

export function MainPanels() {
  const panels = useUiStore((s) => s.panels)

  const maximizedPanel = useMemo(() => {
    for (const [id, state] of Object.entries(panels) as [PanelId, { mode: PanelMode }][]) {
      if (state.mode === 'maximized') return id
    }
    return null
  }, [panels])

  const mainVisible = panels.main.mode === 'normal' || panels.main.mode === 'maximized'
  const inspectorVisible = panels.inspector.mode === 'normal' || panels.inspector.mode === 'maximized'
  const terminalVisible = panels.terminal.mode === 'normal' || panels.terminal.mode === 'maximized'

  // Maximized mode -- show only the maximized panel
  if (maximizedPanel) {
    return (
      <div className="flex h-full flex-col">
        <header className="flex h-11 shrink-0 items-center gap-3 px-4 bg-bg-surface">
          <UrlPill />
          <div className="ml-auto"><ServerStatus /></div>
        </header>
        <div className="min-h-0 flex-1 border-t border-border bg-bg-surface">
          <PanelWrapper id={maximizedPanel} title={PANEL_LABELS[maximizedPanel]}>
            {maximizedPanel === 'main' && <MainViewContent />}
            {maximizedPanel === 'inspector' && <InspectorPanel />}
            {maximizedPanel === 'terminal' && <TerminalPanel />}
          </PanelWrapper>
        </div>
        <MinimizedTabs />
      </div>
    )
  }

  // Normal mode -- resizable grid
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-11 shrink-0 items-center gap-3 px-4 bg-bg-surface">
        <UrlPill />
        <div className="ml-auto"><ServerStatus /></div>
      </header>
      <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
        {/* Top row: main view + inspector */}
        {(mainVisible || inspectorVisible) && (
          <>
            <ResizablePanel defaultSize={70} minSize={30}>
              <ResizablePanelGroup orientation="horizontal">
                {mainVisible && (
                  <ResizablePanel defaultSize={55} minSize={30}>
                    <div className="h-full border-t border-border bg-bg-surface">
                      <PanelWrapper id="main" title="Main">
                        <MainViewContent />
                      </PanelWrapper>
                    </div>
                  </ResizablePanel>
                )}
                {mainVisible && inspectorVisible && <ResizableHandle />}
                {inspectorVisible && (
                  <ResizablePanel defaultSize={45} minSize={20}>
                    <div className="h-full border-t border-border bg-bg-surface">
                      <PanelWrapper id="inspector" title="Inspector">
                        <InspectorPanel />
                      </PanelWrapper>
                    </div>
                  </ResizablePanel>
                )}
              </ResizablePanelGroup>
            </ResizablePanel>
            {terminalVisible && <ResizableHandle />}
          </>
        )}
        {/* Bottom row: terminal full width */}
        {terminalVisible && (
          <ResizablePanel defaultSize={30} minSize={15}>
            <div className="h-full border-t border-border bg-bg-surface">
              <PanelWrapper id="terminal" title="Terminal">
                <TerminalPanel />
              </PanelWrapper>
            </div>
          </ResizablePanel>
        )}
      </ResizablePanelGroup>
      <MinimizedTabs />
    </div>
  )
}
```

**Step 2: Verify build**

Run: `pnpm build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/app/MainPanels.tsx
git commit -m "feat: rewrite MainPanels with vertical layout and panel controls"
```

---

### Task 6: Adapt InspectorPanel for PanelWrapper

Remove InspectorPanel's own header since PanelWrapper now provides it.

**Files:**
- Modify: `src/features/inspector/InspectorPanel.tsx`

**Step 1: Remove internal header from InspectorPanel**

The header div (lines 50-56 currently) should be removed since PanelWrapper provides the title. Keep only the tabs content. The method badge and path info can move into the first tab or be removed from the header.

Update `InspectorPanel.tsx` to remove the header section:

```tsx
import { useEffect } from 'react'
import { Loader2, MousePointerClick } from 'lucide-react'
import { useInspectorStore } from '@/shared/stores/inspectorStore'
import { useFeedStore } from '@/shared/stores'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/components/ui/tabs'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { OverviewTab } from './tabs/OverviewTab'
import { RequestTab } from './tabs/RequestTab'
import { ResponseTab } from './tabs/ResponseTab'
import { MatchedRuleTab } from './tabs/MatchedRuleTab'
import { MethodBadge } from './badges'

export function InspectorPanel() {
  const selectedId = useFeedStore((s) => s.selectedId)
  const { selectedRequest, activeTab, loading, selectRequest, setActiveTab } = useInspectorStore()

  useEffect(() => {
    if (selectedId) {
      selectRequest(selectedId)
    }
  }, [selectedId, selectRequest])

  if (!selectedId) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-text-2">
        <MousePointerClick size={24} strokeWidth={1} />
        <span className="text-[12px]">Select a request from the feed</span>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 size={20} className="animate-spin text-text-2" />
      </div>
    )
  }

  if (!selectedRequest) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-text-2">
        Request not found
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      {/* Method + path context line */}
      <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
        <MethodBadge method={selectedRequest.method} />
        <span className="font-mono text-[12px] font-medium text-text-0">
          {selectedRequest.path}
        </span>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex min-h-0 flex-1 flex-col">
        <TabsList variant="line" className="mx-3 h-8 gap-0">
          <TabsTrigger value="overview" className="h-7 px-3 text-[11px]">Overview</TabsTrigger>
          <TabsTrigger value="request" className="h-7 px-3 text-[11px]">Request</TabsTrigger>
          <TabsTrigger value="response" className="h-7 px-3 text-[11px]">Response</TabsTrigger>
          <TabsTrigger value="rule" className="h-7 px-3 text-[11px]">Matched Rule</TabsTrigger>
        </TabsList>
        <div className="border-b border-border" />
        <ScrollArea className="min-h-0 flex-1">
          <TabsContent value="overview" className="mt-0">
            <OverviewTab request={selectedRequest} />
          </TabsContent>
          <TabsContent value="request" className="mt-0">
            <RequestTab request={selectedRequest} />
          </TabsContent>
          <TabsContent value="response" className="mt-0">
            <ResponseTab request={selectedRequest} />
          </TabsContent>
          <TabsContent value="rule" className="mt-0">
            <MatchedRuleTab request={selectedRequest} />
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  )
}
```

**Step 2: Verify build**

Run: `pnpm build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/features/inspector/InspectorPanel.tsx
git commit -m "refactor: remove InspectorPanel header, PanelWrapper provides it"
```

---

### Task 7: Adapt TerminalPanel for PanelWrapper

Move Terminal's copy/clear buttons from its internal header to the PanelWrapper actions slot. TerminalPanel no longer renders its own header.

**Files:**
- Modify: `src/features/terminal/TerminalPanel.tsx`
- Modify: `src/app/MainPanels.tsx` (pass terminal actions to PanelWrapper)

**Step 1: Export TerminalActions from TerminalPanel**

Update `src/features/terminal/TerminalPanel.tsx` to remove its own header and export action buttons:

```tsx
import { useMemo, useState, useRef, type KeyboardEvent } from 'react'
import { useTerminalStore } from '@/shared/stores/terminalStore'
import { useTerminalCommands } from './useTerminalCommands'
import {
  Terminal,
  TerminalContent,
  TerminalCopyButton,
  TerminalClearButton,
} from '@/shared/components/ai-elements/terminal'

export function TerminalPanelActions() {
  return (
    <>
      <TerminalCopyButton className="size-6 text-text-2 hover:bg-bg-hover hover:text-text-0" />
      <TerminalClearButton className="size-6 text-text-2 hover:bg-bg-hover hover:text-text-0" />
    </>
  )
}

export function TerminalPanel() {
  const entries = useTerminalStore((s) => s.entries)
  const clear = useTerminalStore((s) => s.clear)
  const { execute } = useTerminalCommands()

  const output = useMemo(
    () => entries.map((e) => e.text).join('\n'),
    [entries]
  )

  return (
    <Terminal
      output={output}
      onClear={clear}
      className="h-full rounded-none border-0 bg-bg-surface text-text-0"
    >
      <TerminalContent className="min-h-0 flex-1 max-h-none p-3 text-[12px] leading-relaxed text-text-0 bg-bg-base" />
      <TerminalInput onSubmit={execute} />
    </Terminal>
  )
}

function TerminalInput({ onSubmit }: { onSubmit: (command: string) => void }) {
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const navigateHistory = useTerminalStore((s) => s.navigateHistory)

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && value.trim()) {
      onSubmit(value)
      setValue('')
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setValue(navigateHistory('up'))
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setValue(navigateHistory('down'))
    }
  }

  return (
    <div className="flex items-center border-t border-border px-3 py-1">
      <span className="mr-2 font-mono text-[11px] text-accent">$</span>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type a command..."
        className="terminal-input flex-1 bg-transparent font-mono text-[12px] text-text-0 placeholder:text-text-2"
        spellCheck={false}
        autoComplete="off"
      />
    </div>
  )
}
```

**Step 2: Update MainPanels to pass terminal actions**

In `MainPanels.tsx`, import `TerminalPanelActions` and pass it to the Terminal's PanelWrapper:

```tsx
import { TerminalPanel, TerminalPanelActions } from '@/features/terminal/TerminalPanel'
```

Then wherever `<PanelWrapper id="terminal" title="Terminal">` appears, change to:

```tsx
<PanelWrapper id="terminal" title="Terminal" actions={<TerminalPanelActions />}>
```

**Step 3: Verify build**

Run: `pnpm build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add src/features/terminal/TerminalPanel.tsx src/app/MainPanels.tsx
git commit -m "refactor: move terminal actions to PanelWrapper"
```

---

### Task 8: Add detached panel overlay rendering

Add react-rnd based floating overlay for detached panels in MainPanels.

**Files:**
- Modify: `src/app/MainPanels.tsx`

**Step 1: Add DetachedPanelOverlay component**

Add to `MainPanels.tsx`:

```tsx
import { Rnd } from 'react-rnd'

function DetachedPanelOverlay({ id }: { id: PanelId }) {
  const panel = useUiStore((s) => s.panels[id])
  const updateDetachedRect = useUiStore((s) => s.updateDetachedRect)

  if (panel.mode !== 'detached' || !panel.detachedRect) return null

  const { x, y, width, height } = panel.detachedRect

  return (
    <Rnd
      default={{ x, y, width, height }}
      position={{ x, y }}
      size={{ width, height }}
      minWidth={300}
      minHeight={200}
      bounds="parent"
      className="z-50 overflow-hidden rounded-lg border border-border bg-bg-surface shadow-lg"
      onDragStop={(_e, d) => {
        updateDetachedRect(id, { x: d.x, y: d.y, width, height })
      }}
      onResizeStop={(_e, _dir, ref, _delta, pos) => {
        updateDetachedRect(id, {
          x: pos.x,
          y: pos.y,
          width: parseInt(ref.style.width, 10),
          height: parseInt(ref.style.height, 10),
        })
      }}
      dragHandleClassName="panel-drag-handle"
    >
      <PanelWrapper id={id} title={PANEL_LABELS[id]} dragHandle>
        {id === 'main' && <MainViewContent />}
        {id === 'inspector' && <InspectorPanel />}
        {id === 'terminal' && <TerminalPanel />}
      </PanelWrapper>
    </Rnd>
  )
}
```

**Step 2: Update PanelWrapper to support drag handle**

Add a `dragHandle` prop to `PanelWrapper`. When true, add `panel-drag-handle` className to the header div so react-rnd can use it as the drag handle:

In `src/shared/components/PanelWrapper.tsx`, add to props:

```typescript
dragHandle?: boolean
```

And on the header div, conditionally add the class:

```tsx
<div className={`flex shrink-0 items-center gap-2 border-b border-border px-3 py-1.5 ${dragHandle ? 'panel-drag-handle cursor-grab' : ''}`}>
```

**Step 3: Render detached overlays in MainPanels**

In the MainPanels return, wrap the content in a `relative` container and render detached overlays:

```tsx
<div className="relative flex h-full flex-col">
  {/* ... existing layout ... */}

  {/* Detached panel overlays */}
  {panels.main.mode === 'detached' && <DetachedPanelOverlay id="main" />}
  {panels.inspector.mode === 'detached' && <DetachedPanelOverlay id="inspector" />}
  {panels.terminal.mode === 'detached' && <DetachedPanelOverlay id="terminal" />}
</div>
```

**Step 4: Verify build**

Run: `pnpm build`
Expected: Build succeeds

**Step 5: Commit**

```bash
git add src/app/MainPanels.tsx src/shared/components/PanelWrapper.tsx
git commit -m "feat: add detached panel overlay with react-rnd"
```

---

### Task 9: Update state persistence

Add panel state to `useStatePersistence` so panel modes and detached rects survive page reloads.

**Files:**
- Modify: `src/shared/hooks/useStatePersistence.ts`

**Step 1: Add panels to PersistedState**

```typescript
import type { PanelId, PanelState } from '@/shared/stores'

interface PersistedState {
  activeSection: string
  sidebarCollapsed: boolean
  selectedEndpointId: string | null
  feedFilters: { types: string[]; errorsOnly: boolean; search: string }
  panels?: Record<string, PanelState>
}
```

**Step 2: Add restore + save for panels**

In the restore effect, add:

```typescript
if (state.panels) {
  const current = useUiStore.getState().panels
  useUiStore.setState({
    panels: { ...current, ...state.panels },
  })
}
```

In the save function, add `panels: uiState.panels` to the persisted state object.

**Step 3: Verify build**

Run: `pnpm build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add src/shared/hooks/useStatePersistence.ts
git commit -m "feat: persist panel state to localStorage"
```

---

### Task 10: Remove old ActivityRail.tsx and clean up header from MainPanels

**Files:**
- Delete: `src/app/ActivityRail.tsx`
- Modify: `src/app/MainPanels.tsx` (remove PanelLeft toggle button import if no longer needed)

**Step 1: Delete ActivityRail.tsx**

Verify no remaining imports reference it:

Run: `grep -r "ActivityRail" src/`
Expected: No matches (AppShell already updated in Task 4)

Delete the file.

**Step 2: Verify build**

Run: `pnpm build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git rm src/app/ActivityRail.tsx
git commit -m "chore: remove deprecated ActivityRail component"
```

---

### Task 11: Run full test suite and fix issues

**Step 1: Run all tests**

Run: `pnpm test`
Expected: All tests pass

**Step 2: Run build**

Run: `pnpm build`
Expected: Build succeeds with no errors

**Step 3: Fix any test or type failures**

If any tests fail due to the store changes (e.g., tests that import `useUiStore` and rely on the old shape), update them to include the new `panels` state in their setup.

**Step 4: Commit fixes if any**

```bash
git add -A
git commit -m "fix: update tests for new panel state"
```
