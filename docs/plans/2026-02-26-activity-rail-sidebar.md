# Activity Rail + Content Sidebar Layout Restructure

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Replace the single shadcn Sidebar with a spec-compliant two-column layout: a 48px Activity Rail (icon buttons) and a 220px Content Sidebar (project dropdown + section-specific content).

**Architecture:** The current `AppSidebar` merges navigation and content into one shadcn Sidebar component. The design spec (`design-specification.md` sections 1-4) calls for two separate columns: an `ActivityRail` (48px, icon-only nav) and a `ContentSidebar` (220px, collapsible content panel). The new components use plain Tailwind + existing shadcn primitives (Tooltip, DropdownMenu, Button). The 710-line shadcn `sidebar.tsx` is deleted entirely.

**Tech Stack:** React 19, Tailwind CSS 4, Zustand 5, lucide-react, existing shadcn/ui primitives (Tooltip, DropdownMenu)

---

### Task 1: Revert uiStore -- remove endpointTypeFilter

The `endpointTypeFilter` was added to fix the sidebar highlight bug, but it's no longer needed. The Activity Rail has a single "Endpoints" section, and the `EndpointSidebar` manages its own type tabs internally.

**Files:**
- Modify: `src/shared/stores/uiStore.ts`
- Modify: `src/shared/stores/__tests__/uiStore.test.ts`

**Step 1: Revert uiStore to original shape**

Replace `src/shared/stores/uiStore.ts` with:

```typescript
import { create } from 'zustand'

export type SidebarSection = 'feed' | 'endpoints' | 'recordings' | 'flows' | 'environments' | 'import-export' | 'tunnel' | 'settings'

interface UiState {
  activeSection: SidebarSection
  sidebarCollapsed: boolean
  setActiveSection: (section: SidebarSection) => void
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
}

export const useUiStore = create<UiState>((set) => ({
  activeSection: 'endpoints',
  sidebarCollapsed: false,
  setActiveSection: (section) => set({ activeSection: section }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
}))
```

**Step 2: Revert uiStore test**

Replace `src/shared/stores/__tests__/uiStore.test.ts` with:

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { useUiStore } from '../uiStore'

describe('uiStore', () => {
  beforeEach(() => {
    useUiStore.setState({
      activeSection: 'endpoints',
      sidebarCollapsed: false,
    })
  })

  it('changes active section', () => {
    useUiStore.getState().setActiveSection('feed')
    expect(useUiStore.getState().activeSection).toBe('feed')
  })

  it('toggles sidebar', () => {
    useUiStore.getState().toggleSidebar()
    expect(useUiStore.getState().sidebarCollapsed).toBe(true)
    useUiStore.getState().toggleSidebar()
    expect(useUiStore.getState().sidebarCollapsed).toBe(false)
  })

  it('sets sidebar collapsed directly', () => {
    useUiStore.getState().setSidebarCollapsed(true)
    expect(useUiStore.getState().sidebarCollapsed).toBe(true)
    useUiStore.getState().setSidebarCollapsed(false)
    expect(useUiStore.getState().sidebarCollapsed).toBe(false)
  })
})
```

**Step 3: Revert EndpointSidebar to local state**

In `src/features/endpoints/EndpointSidebar.tsx`:
- Change import from `{ useMemo }` back to `{ useState, useMemo }`
- Remove `useUiStore` from the store import
- Replace the two `useUiStore` lines with: `const [activeTab, setActiveTab] = useState<EndpointType>('mock')`

**Step 4: Run tests to verify**

Run: `pnpm test -- src/shared/stores/__tests__/uiStore.test.ts`
Expected: 3 tests PASS

**Step 5: Run build to verify no type errors**

Run: `pnpm build`
Expected: Build succeeds

**Step 6: Commit**

```bash
git add src/shared/stores/uiStore.ts src/shared/stores/__tests__/uiStore.test.ts src/features/endpoints/EndpointSidebar.tsx
git commit -m "revert: remove endpointTypeFilter from uiStore"
```

---

### Task 2: Create ActivityRail component

The Activity Rail is a 48px-wide vertical column of icon buttons that switches the sidebar content. It reads/writes `activeSection` from `useUiStore`.

**Files:**
- Create: `src/app/ActivityRail.tsx`
- Create: `src/app/__tests__/ActivityRail.test.tsx`

**Step 1: Write the test**

Create `src/app/__tests__/ActivityRail.test.tsx`:

```tsx
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ActivityRail } from '../ActivityRail'
import { useUiStore } from '@/shared/stores'

describe('ActivityRail', () => {
  beforeEach(() => {
    useUiStore.setState({ activeSection: 'endpoints', sidebarCollapsed: false })
  })

  it('renders all navigation buttons', () => {
    render(<ActivityRail />)
    expect(screen.getByLabelText('Request Feed')).toBeInTheDocument()
    expect(screen.getByLabelText('Endpoints')).toBeInTheDocument()
    expect(screen.getByLabelText('Recordings')).toBeInTheDocument()
    expect(screen.getByLabelText('Flows')).toBeInTheDocument()
    expect(screen.getByLabelText('Environments')).toBeInTheDocument()
    expect(screen.getByLabelText('Import / Export')).toBeInTheDocument()
    expect(screen.getByLabelText('Tunnel')).toBeInTheDocument()
    expect(screen.getByLabelText('Settings')).toBeInTheDocument()
  })

  it('highlights the active section', () => {
    render(<ActivityRail />)
    const btn = screen.getByLabelText('Endpoints')
    expect(btn.className).toContain('text-accent')
  })

  it('changes active section on click', async () => {
    const user = userEvent.setup()
    render(<ActivityRail />)
    await user.click(screen.getByLabelText('Flows'))
    expect(useUiStore.getState().activeSection).toBe('flows')
  })
})
```

**Step 2: Run test to verify it fails**

Run: `pnpm test -- src/app/__tests__/ActivityRail.test.tsx`
Expected: FAIL -- module not found

**Step 3: Write the ActivityRail component**

Create `src/app/ActivityRail.tsx`:

```tsx
import { useUiStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'
import {
  Radio,
  Globe,
  Disc,
  GitBranch,
  Variable,
  ArrowDownUp,
  Tunnel,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/shared/components/ui/tooltip'

interface RailItem {
  icon: LucideIcon
  label: string
  section: SidebarSection
}

const topItems: RailItem[] = [
  { icon: Radio, label: 'Request Feed', section: 'feed' },
  { icon: Globe, label: 'Endpoints', section: 'endpoints' },
  { icon: Disc, label: 'Recordings', section: 'recordings' },
  { icon: GitBranch, label: 'Flows', section: 'flows' },
  { icon: Variable, label: 'Environments', section: 'environments' },
  { icon: ArrowDownUp, label: 'Import / Export', section: 'import-export' },
]

const bottomItems: RailItem[] = [
  { icon: Tunnel, label: 'Tunnel', section: 'tunnel' },
  { icon: Settings, label: 'Settings', section: 'settings' },
]

function RailButton({ item }: { item: RailItem }) {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  const isActive = activeSection === item.section

  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button
          className={`flex h-9 w-9 items-center justify-center rounded transition-colors ${
            isActive
              ? 'text-accent bg-accent-soft'
              : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
          }`}
          onClick={() => setActiveSection(item.section)}
          aria-label={item.label}
        >
          <item.icon size={18} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  )
}

export function ActivityRail() {
  return (
    <nav className="flex w-12 shrink-0 flex-col items-center border-r border-border bg-bg-surface py-2">
      <div className="flex flex-col items-center gap-1">
        {topItems.map((item) => (
          <RailButton key={item.section} item={item} />
        ))}
      </div>
      <div className="flex-1" />
      <div className="flex flex-col items-center gap-1">
        {bottomItems.map((item) => (
          <RailButton key={item.section} item={item} />
        ))}
      </div>
    </nav>
  )
}
```

**Important:** The `Tunnel` and `Variable` icons may not exist in lucide-react. Check `lucide-react` exports. If `Tunnel` doesn't exist, use `Globe` (already used for tunnel in the current sidebar). If `Variable` doesn't exist, use `Layers` (already used for environments). The current `AppSidebar` uses these icon mappings:
- Feed: `Radio`
- Endpoints: `Globe` (spec says Globe, but current code uses individual endpoint type icons -- use `Globe` for the single "Endpoints" rail button)
- Recordings: `Radio` (current code uses `Radio` -- spec says `Disc`, use `Disc`)
- Flows: `GitBranch`
- Environments: `Layers` (if `Variable` unavailable)
- Import/Export: `FileText` (current) or `ArrowDownUp` (spec) -- check if `ArrowDownUp` exists, else use `ArrowUpDown`
- Tunnel: `Globe` (if `Tunnel` unavailable)
- Settings: `Settings`

Verify icon availability with: `grep -r "export.*Tunnel\|export.*Variable\|export.*ArrowDownUp\|export.*Disc" node_modules/lucide-react/dist/` or just try the build. Fall back to the icons already used in `AppSidebar.tsx` if needed.

**Step 4: Run test to verify it passes**

Run: `pnpm test -- src/app/__tests__/ActivityRail.test.tsx`
Expected: 3 tests PASS

**Step 5: Commit**

```bash
git add src/app/ActivityRail.tsx src/app/__tests__/ActivityRail.test.tsx
git commit -m "feat: add ActivityRail component"
```

---

### Task 3: Create ContentSidebar component

The Content Sidebar is a 220px collapsible panel. It has a project dropdown header and switches content based on `activeSection`. It mounts `EndpointSidebar` for the "endpoints" section and placeholder content for other sections.

**Files:**
- Create: `src/app/ContentSidebar.tsx`
- Create: `src/app/__tests__/ContentSidebar.test.tsx`

**Step 1: Write the test**

Create `src/app/__tests__/ContentSidebar.test.tsx`:

```tsx
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ContentSidebar } from '../ContentSidebar'
import { useUiStore, useProjectStore } from '@/shared/stores'

describe('ContentSidebar', () => {
  beforeEach(() => {
    useUiStore.setState({ activeSection: 'endpoints', sidebarCollapsed: false })
    useProjectStore.setState({
      projects: [{ id: 'p1', name: 'Test Project', port: 3000, is_running: false }],
      activeProject: { id: 'p1', name: 'Test Project', port: 3000, is_running: false },
    } as any)
  })

  it('shows project name in header', () => {
    render(<ContentSidebar />)
    expect(screen.getByText('Test Project')).toBeInTheDocument()
  })

  it('shows section title', () => {
    render(<ContentSidebar />)
    expect(screen.getByText('ENDPOINTS')).toBeInTheDocument()
  })

  it('hides when collapsed', () => {
    useUiStore.setState({ sidebarCollapsed: true })
    const { container } = render(<ContentSidebar />)
    expect(container.firstChild).toHaveClass('w-0')
  })

  it('shows different section title when section changes', () => {
    useUiStore.setState({ activeSection: 'flows' })
    render(<ContentSidebar />)
    expect(screen.getByText('FLOWS')).toBeInTheDocument()
  })
})
```

**Step 2: Run test to verify it fails**

Run: `pnpm test -- src/app/__tests__/ContentSidebar.test.tsx`
Expected: FAIL -- module not found

**Step 3: Write the ContentSidebar component**

Create `src/app/ContentSidebar.tsx`:

```tsx
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useUiStore, useProjectStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'
import { EndpointSidebar } from '@/features/endpoints/EndpointSidebar'
import { CreateEndpointDialog } from '@/features/endpoints/CreateEndpointDialog'

const SECTION_TITLES: Record<SidebarSection, string> = {
  feed: 'REQUEST FEED',
  endpoints: 'ENDPOINTS',
  recordings: 'RECORDINGS',
  flows: 'FLOWS',
  environments: 'ENVIRONMENTS',
  'import-export': 'IMPORT / EXPORT',
  tunnel: 'TUNNEL',
  settings: 'SETTINGS',
}

function ProjectDropdown() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const projects = useProjectStore((s) => s.projects)
  const setActive = useProjectStore((s) => s.setActive)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-bg-hover transition-colors">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              activeProject?.is_running ? 'bg-green' : 'bg-neutral-500'
            }`}
          />
          <span className="flex-1 truncate text-left text-text-0">
            {activeProject?.name ?? 'No project'}
          </span>
          <ChevronDown size={14} className="shrink-0 text-text-2" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={4} className="w-[200px]">
        {projects.map((p) => (
          <DropdownMenuItem key={p.id} onClick={() => setActive(p.id)}>
            <span
              className={`mr-2 h-2 w-2 rounded-full ${
                p.is_running ? 'bg-green' : 'bg-neutral-500'
              }`}
            />
            {p.name}
            <span className="ml-auto pl-3 text-text-2">:{p.port}</span>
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
          + New Project
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SectionContent() {
  const activeSection = useUiStore((s) => s.activeSection)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  switch (activeSection) {
    case 'endpoints':
      return (
        <>
          <EndpointSidebar onCreateClick={() => setCreateDialogOpen(true)} />
          <CreateEndpointDialog
            open={createDialogOpen}
            onOpenChange={setCreateDialogOpen}
          />
        </>
      )
    default:
      return (
        <div className="flex flex-1 items-center justify-center px-4">
          <p className="text-xs text-text-3 text-center">
            {SECTION_TITLES[activeSection]} content
          </p>
        </div>
      )
  }
}

export function ContentSidebar() {
  const activeSection = useUiStore((s) => s.activeSection)
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)

  return (
    <div
      className={`shrink-0 flex flex-col border-r border-border bg-bg-surface transition-[width] duration-200 overflow-hidden ${
        sidebarCollapsed ? 'w-0 border-r-0' : 'w-[220px]'
      }`}
    >
      <div className="shrink-0 border-b border-border px-2 py-2">
        <ProjectDropdown />
      </div>
      <div className="shrink-0 px-3 py-2">
        <span className="text-[10px] font-medium uppercase tracking-wider text-text-2">
          {SECTION_TITLES[activeSection]}
        </span>
      </div>
      <div className="flex flex-1 flex-col min-h-0">
        <SectionContent />
      </div>
    </div>
  )
}
```

**Step 4: Run test to verify it passes**

Run: `pnpm test -- src/app/__tests__/ContentSidebar.test.tsx`
Expected: 4 tests PASS (some may need adjustment based on how project store state shape is mocked)

**Step 5: Commit**

```bash
git add src/app/ContentSidebar.tsx src/app/__tests__/ContentSidebar.test.tsx
git commit -m "feat: add ContentSidebar component"
```

---

### Task 4: Wire up AppShell and clean up old components

Replace the shadcn `SidebarProvider` + `AppSidebar` with the new `ActivityRail` + `ContentSidebar`. Remove `SidebarTrigger` from `MainPanels`. Delete `AppSidebar.tsx` and `sidebar.tsx`.

**Files:**
- Modify: `src/app/AppShell.tsx`
- Modify: `src/app/MainPanels.tsx`
- Delete: `src/app/AppSidebar.tsx`
- Delete: `src/shared/components/ui/sidebar.tsx`

**Step 1: Update AppShell**

Replace `src/app/AppShell.tsx` with:

```tsx
import { Titlebar } from './Titlebar'
import { ActivityRail } from './ActivityRail'
import { ContentSidebar } from './ContentSidebar'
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
        <ActivityRail />
        <ContentSidebar />
        <main className="flex-1 min-w-0">
          <MainPanels />
        </main>
      </div>
      <StatusBar />
    </div>
  )
}
```

**Step 2: Update MainPanels -- remove SidebarTrigger**

In `src/app/MainPanels.tsx`:
- Remove the import: `import { SidebarTrigger } from '@/shared/components/ui/sidebar'`
- Remove `<SidebarTrigger />` from the header JSX
- Remove the `<Separator>` that was next to it (it was a visual divider after the trigger)
- Remove the `Separator` import if no longer used

The header should become:

```tsx
<header className="flex h-11 shrink-0 items-center gap-3 px-4 bg-bg-surface">
  <UrlPill />
  <div className="ml-auto">
    <ServerStatus />
  </div>
</header>
```

**Step 3: Delete AppSidebar.tsx**

```bash
rm src/app/AppSidebar.tsx
```

**Step 4: Delete sidebar.tsx**

```bash
rm src/shared/components/ui/sidebar.tsx
```

**Step 5: Run build to verify no broken imports**

Run: `pnpm build`
Expected: Build succeeds with no import errors

**Step 6: Run full test suite**

Run: `pnpm test`
Expected: All non-worktree tests pass (the 3 worktree test files may still fail -- those are pre-existing)

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: replace shadcn Sidebar with ActivityRail + ContentSidebar

Restructures the app shell layout to match the design spec:
- ActivityRail (48px): icon-only nav column with tooltips
- ContentSidebar (220px): collapsible content panel with project
  dropdown and section-specific content
- Deletes AppSidebar and 710-line shadcn sidebar.tsx"
```

---

### Task 5: Wrap Tooltip provider

The `ActivityRail` uses shadcn `Tooltip` which requires a `TooltipProvider` ancestor. Verify this is already mounted in the app's provider tree. If not, add it.

**Files:**
- Modify (maybe): `src/app/App.tsx` or wherever providers are mounted

**Step 1: Check for existing TooltipProvider**

Search for `TooltipProvider` in `src/`. If it already exists in the component tree, this task is done.

If not found, wrap the app content in `App.tsx`:

```tsx
import { TooltipProvider } from '@/shared/components/ui/tooltip'

// Inside the return, wrap existing content:
<TooltipProvider delayDuration={300}>
  {/* existing app content */}
</TooltipProvider>
```

**Step 2: Run build and manual verify**

Run: `pnpm build`
Expected: Build succeeds

Run: `pnpm dev` (manual check)
Expected: Hovering rail buttons shows tooltip on right side

**Step 3: Commit (if changes were needed)**

```bash
git add src/app/App.tsx
git commit -m "feat: add TooltipProvider for ActivityRail tooltips"
```

---

### Task 6: Verify keyboard shortcuts still work

The `useKeyboard` hook in `src/app/useKeyboard.ts` uses `useUiStore` for Ctrl+1-6 (section switching) and Ctrl+B (sidebar toggle). These should still work since the store API hasn't changed.

**Files:**
- No changes expected -- verification only

**Step 1: Review useKeyboard.ts**

Confirm it only uses `setActiveSection` and `toggleSidebar` from `useUiStore`. Both still exist.

**Step 2: Run build**

Run: `pnpm build`
Expected: Build succeeds

**Step 3: Manual test**

Run `pnpm dev` and verify:
- Ctrl+1 through Ctrl+6 switch rail sections
- Ctrl+B collapses/expands the content sidebar
- Ctrl+, opens settings

---

## Summary

| Task | What | Creates/Modifies |
|-|-|-|
| 1 | Revert uiStore (remove endpointTypeFilter) | uiStore.ts, test, EndpointSidebar.tsx |
| 2 | Create ActivityRail | ActivityRail.tsx + test |
| 3 | Create ContentSidebar | ContentSidebar.tsx + test |
| 4 | Wire AppShell, delete old components | AppShell.tsx, MainPanels.tsx, delete AppSidebar.tsx + sidebar.tsx |
| 5 | Ensure TooltipProvider is mounted | App.tsx (maybe) |
| 6 | Verify keyboard shortcuts | No changes, verification only |

**Net result:** +2 new files (ActivityRail, ContentSidebar), -2 deleted files (AppSidebar, sidebar.tsx), ~750 lines removed, ~150 lines added.
