# Settings Page Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Wire the settings navigation into the app layout so it renders full-width (no inspector) and shows all configurable settings with descriptions using shadcn controls.

**Architecture:** When `activeSection === 'settings'`, `MainPanels` bypasses the main+inspector resizable split and renders `SettingsPanel` full-width. The existing `SettingsPanel.tsx` is rebuilt to cover all `AppSettings` fields grouped by category, with each row showing label, description, and a shadcn control (Switch, Select, Input). The existing `LicensePanel` component is embedded for the license section. The existing `ErrorReportsPanel` is embedded for the developer section.

**Tech Stack:** React 19, shadcn/ui (Switch, Select, Input), Zustand (useSettingsStore, useLicenseStore), Tailwind CSS 4

---

### Task 1: Wire settings into MainPanels layout

**Files:**
- Modify: `src/app/MainPanels.tsx:39-68` (MainViewContent function)
- Modify: `src/app/MainPanels.tsx:96-141` (MainPanels component)

This task has two parts: routing the settings section in `MainViewContent`, and making the layout bypass the inspector when settings is active.

**Step 1: Add settings route to MainViewContent**

In `src/app/MainPanels.tsx`, add a case for `settings` before the fallback in `MainViewContent()`:

```tsx
// Add import at top
import { SettingsPanel } from '@/features/settings/SettingsPanel'

// Add before the fallback return in MainViewContent():
if (activeSection === 'settings') {
  return <SettingsPanel />
}
```

**Step 2: Bypass inspector when settings is active**

In the `MainPanels` component, read `activeSection` and suppress the inspector when settings is active. The key change is in the `showInspector` logic:

```tsx
export function MainPanels() {
  const panels = useUiStore((s) => s.panels)
  const activeSection = useUiStore((s) => s.activeSection)

  const mainMode = panels.main.mode
  const inspectorMode = panels.inspector.mode
  const terminalMode = panels.terminal.mode

  const showMain = mainMode === 'normal'
  const showInspector = inspectorMode === 'normal' && activeSection !== 'settings'
  const showTerminal = terminalMode === 'normal'
  const showTopRow = showMain || showInspector
  // ... rest unchanged
```

**Step 3: Verify manually**

Run: `pnpm dev`

Click "Settings" in the sidebar. Confirm:
- Settings content appears full-width (no inspector panel)
- Clicking back to "Endpoints" restores the inspector
- Terminal panel is unaffected

**Step 4: Commit**

```bash
git add src/app/MainPanels.tsx
git commit -m "feat(settings): wire settings route into main layout"
```

---

### Task 2: Rebuild SettingsPanel with all settings and shadcn controls

**Files:**
- Modify: `src/features/settings/SettingsPanel.tsx` (full rewrite)

**Step 1: Write the complete SettingsPanel**

Rewrite `src/features/settings/SettingsPanel.tsx` with all setting groups. The component uses:
- shadcn `Switch` for booleans
- shadcn `Select` for theme and MCP logging mode
- shadcn `Input` for port numbers
- Existing `LicensePanel` for the license section
- Existing `ErrorReportsPanel` for crash reports in the developer section

Each `SettingsRow` shows a label, description, and right-aligned control.

```tsx
import { useSettingsStore } from '@/shared/stores'
import { Switch } from '@/shared/components/ui/switch'
import { Input } from '@/shared/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { LicensePanel } from '@/features/licensing/LicensePanel'
import { ErrorReportsPanel } from './ErrorReportsPanel'
import type { Theme, McpLoggingMode } from '@/shared/types'

export function SettingsPanel() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const setTheme = useSettingsStore((s) => s.setTheme)

  if (!settings) return null

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-6 p-6">
        <h2 className="text-[14px] font-semibold text-text-0">Settings</h2>

        <SettingsGroup title="Appearance">
          <SettingsRow
            label="Theme"
            description="Choose the application color theme"
          >
            <Select value={settings.theme} onValueChange={(v) => setTheme(v as Theme)}>
              <SelectTrigger className="w-32 h-8 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow
            label="Animations"
            description="Enable UI transition animations"
          >
            <Switch
              size="sm"
              checked={settings.animations_enabled}
              onCheckedChange={(v) => update({ animations_enabled: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Scrollbar visibility"
            description="Always show scrollbars instead of auto-hiding"
          >
            <Switch
              size="sm"
              checked={settings.scrollbar_always_visible}
              onCheckedChange={(v) => update({ scrollbar_always_visible: v })}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="General">
          <SettingsRow
            label="Confirm before delete"
            description="Show a confirmation dialog before deleting items"
          >
            <Switch
              size="sm"
              checked={settings.confirm_before_delete}
              onCheckedChange={(v) => update({ confirm_before_delete: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Close to tray"
            description="Minimize to system tray instead of quitting"
          >
            <Switch
              size="sm"
              checked={settings.close_to_tray}
              onCheckedChange={(v) => update({ close_to_tray: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Minimize on start"
            description="Start the app minimized to system tray"
          >
            <Switch
              size="sm"
              checked={settings.minimize_on_start}
              onCheckedChange={(v) => update({ minimize_on_start: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Start on boot"
            description="Launch automatically when you log in"
          >
            <Switch
              size="sm"
              checked={settings.start_on_boot}
              onCheckedChange={(v) => {
                import('@/services/tauri').then(({ settingsCommands }) => {
                  settingsCommands.setStartOnBoot(v)
                })
              }}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="Server">
          <SettingsRow
            label="Default port"
            description="Default port for new projects (1-65535)"
          >
            <Input
              type="number"
              value={settings.default_port}
              onChange={(e) => update({ default_port: Number(e.target.value) })}
              className="h-8 w-24 text-[12px]"
              min={1}
              max={65535}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="Updates">
          <SettingsRow
            label="Check on launch"
            description="Check for updates when the app starts"
          >
            <Switch
              size="sm"
              checked={settings.check_updates_on_launch}
              onCheckedChange={(v) => update({ check_updates_on_launch: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Auto-download"
            description="Download updates automatically in the background"
          >
            <Switch
              size="sm"
              checked={settings.auto_download_updates}
              onCheckedChange={(v) => update({ auto_download_updates: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Auto-install"
            description="Install updates automatically when downloaded"
          >
            <Switch
              size="sm"
              checked={settings.auto_install_updates}
              onCheckedChange={(v) => update({ auto_install_updates: v })}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="MCP Server">
          <SettingsRow
            label="Port"
            description="Port for the MCP server (1-65535)"
          >
            <Input
              type="number"
              value={settings.mcp_port}
              onChange={(e) => update({ mcp_port: Number(e.target.value) })}
              className="h-8 w-24 text-[12px]"
              min={1}
              max={65535}
            />
          </SettingsRow>
          <SettingsRow
            label="Auto-start"
            description="Start MCP server when the app launches"
          >
            <Switch
              size="sm"
              checked={settings.mcp_auto_start}
              onCheckedChange={(v) => update({ mcp_auto_start: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Logging mode"
            description="How MCP server logs are handled"
          >
            <Select
              value={settings.mcp_logging_mode}
              onValueChange={(v) => update({ mcp_logging_mode: v as McpLoggingMode })}
            >
              <SelectTrigger className="w-32 h-8 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">Off</SelectItem>
                <SelectItem value="rolling">Rolling</SelectItem>
                <SelectItem value="persist">Persist</SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="License">
          <LicensePanel />
        </SettingsGroup>

        <SettingsGroup title="Developer">
          <SettingsRow
            label="Developer mode"
            description="Enable developer tools and debug features"
          >
            <Switch
              size="sm"
              checked={settings.developer_mode}
              onCheckedChange={(v) => update({ developer_mode: v })}
            />
          </SettingsRow>
          <SettingsRow
            label="Error reporting"
            description="Send anonymous crash reports to help improve the app"
          >
            <Switch
              size="sm"
              checked={settings.error_reporting_enabled}
              onCheckedChange={(v) => update({ error_reporting_enabled: v })}
            />
          </SettingsRow>
          <ErrorReportsPanel />
        </SettingsGroup>
      </div>
    </div>
  )
}

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-[12px] font-semibold uppercase text-text-2">{title}</h3>
      <div className="space-y-1 rounded border border-border p-3">{children}</div>
    </div>
  )
}

function SettingsRow({
  label,
  description,
  children,
}: {
  label: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <div className="min-w-0">
        <div className="text-[12px] text-text-1">{label}</div>
        {description && (
          <div className="text-[11px] text-text-2">{description}</div>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
```

**Step 2: Verify manually**

Run: `pnpm dev`

Navigate to Settings. Confirm:
- All 7 groups render (Appearance, General, Server, Updates, MCP Server, License, Developer)
- Switches toggle and persist (reload to verify)
- Select dropdowns work for theme and MCP logging
- Number inputs accept valid ports
- License section shows current plan and activation input
- Error reports section shows crash report list

**Step 3: Commit**

```bash
git add src/features/settings/SettingsPanel.tsx
git commit -m "feat(settings): rebuild settings panel with all settings and descriptions"
```

---

### Task 3: Handle start_on_boot correctly

**Files:**
- Modify: `src/features/settings/SettingsPanel.tsx` (start_on_boot row)
- Modify: `src/shared/stores/settingsStore.ts` (add setStartOnBoot action)

The `start_on_boot` setting uses a separate IPC command (`set_start_on_boot`) because it interacts with the OS autostart plugin. The current SettingsPanel code from Task 2 uses a dynamic import -- cleaner to add a proper store action.

**Step 1: Add setStartOnBoot to settingsStore**

In `src/shared/stores/settingsStore.ts`, add a `setStartOnBoot` action:

```ts
interface SettingsState {
  settings: AppSettings | null
  loading: boolean
  load: () => Promise<void>
  update: (patch: UpdateSettingsData) => Promise<void>
  setTheme: (theme: Theme) => Promise<void>
  setStartOnBoot: (enabled: boolean) => Promise<void>
}
```

Implementation inside the store:

```ts
setStartOnBoot: async (enabled) => {
  const current = get().settings
  if (!current) return
  const updated = await settingsCommands.setStartOnBoot(enabled)
  set({ settings: updated })
},
```

**Step 2: Update SettingsPanel to use the store action**

Replace the dynamic import in the start_on_boot row:

```tsx
// Add to store selectors at top of SettingsPanel:
const setStartOnBoot = useSettingsStore((s) => s.setStartOnBoot)

// Replace the start_on_boot Switch onCheckedChange:
<Switch
  size="sm"
  checked={settings.start_on_boot}
  onCheckedChange={setStartOnBoot}
/>
```

**Step 3: Add test for setStartOnBoot**

In `src/shared/stores/__tests__/settingsStore.test.ts`, add:

```ts
const mockSetStartOnBoot = vi.fn()

// Update the mock to include setStartOnBoot:
vi.mock('@/services/tauri', () => ({
  settingsCommands: {
    get: (...args: unknown[]) => mockGet(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    setStartOnBoot: (...args: unknown[]) => mockSetStartOnBoot(...args),
    getStartOnBootStatus: vi.fn(),
  },
}))

// Add test:
describe('setStartOnBoot', () => {
  it('calls setStartOnBoot command and updates settings', async () => {
    useSettingsStore.setState({ settings: mockSettings })
    const updated = { ...mockSettings, start_on_boot: true }
    mockSetStartOnBoot.mockResolvedValue(updated)

    await useSettingsStore.getState().setStartOnBoot(true)

    expect(mockSetStartOnBoot).toHaveBeenCalledWith(true)
    expect(useSettingsStore.getState().settings?.start_on_boot).toBe(true)
  })

  it('does nothing when settings not loaded', async () => {
    await useSettingsStore.getState().setStartOnBoot(true)

    expect(mockSetStartOnBoot).not.toHaveBeenCalled()
  })
})
```

**Step 4: Run tests**

Run: `pnpm test -- --run src/shared/stores/__tests__/settingsStore.test.ts`
Expected: All tests pass

**Step 5: Commit**

```bash
git add src/shared/stores/settingsStore.ts src/features/settings/SettingsPanel.tsx src/shared/stores/__tests__/settingsStore.test.ts
git commit -m "feat(settings): add setStartOnBoot store action"
```

---

### Task 4: Write SettingsPanel render test

**Files:**
- Create: `src/features/settings/__tests__/SettingsPanel.test.tsx`

**Step 1: Write the test**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SettingsPanel } from '../SettingsPanel'
import type { AppSettings } from '@/shared/types'

const mockSettings: AppSettings = {
  theme: 'dark',
  default_port: 3000,
  close_to_tray: false,
  minimize_on_start: false,
  scrollbar_always_visible: false,
  confirm_before_delete: true,
  animations_enabled: true,
  check_updates_on_launch: true,
  auto_download_updates: false,
  auto_install_updates: false,
  start_on_boot: false,
  mcp_port: 3001,
  mcp_auto_start: false,
  mcp_logging_mode: 'off',
  developer_mode: false,
  error_reporting_enabled: true,
  license_key: null,
  license_email: null,
  license_status: 'free',
  license_activated_at: null,
  machine_id: null,
}

vi.mock('@/services/tauri', () => ({
  settingsCommands: {
    get: vi.fn(),
    update: vi.fn(),
    setStartOnBoot: vi.fn(),
    getStartOnBootStatus: vi.fn(),
  },
  licenseCommands: {
    getInfo: vi.fn().mockResolvedValue({
      status: 'free',
      key: null,
      email: null,
      activated_at: null,
      machine_id: null,
      limits: { max_projects: 3, max_endpoints: 10, max_requests: 500 },
    }),
    getMachineId: vi.fn().mockResolvedValue('test-machine-id'),
    activateKey: vi.fn(),
    activateEmail: vi.fn(),
    clear: vi.fn(),
    checkStatus: vi.fn(),
  },
  errorCommands: {
    list: vi.fn().mockResolvedValue([]),
    getContent: vi.fn(),
    delete: vi.fn(),
    deleteAll: vi.fn(),
  },
}))

const { useSettingsStore } = await import('@/shared/stores/settingsStore')

describe('SettingsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSettingsStore.setState({ settings: mockSettings, loading: false })
  })

  it('renders nothing when settings not loaded', () => {
    useSettingsStore.setState({ settings: null })
    const { container } = render(<SettingsPanel />)
    expect(container.innerHTML).toBe('')
  })

  it('renders all section groups', () => {
    render(<SettingsPanel />)
    expect(screen.getByText('Appearance')).toBeInTheDocument()
    expect(screen.getByText('General')).toBeInTheDocument()
    expect(screen.getByText('Server')).toBeInTheDocument()
    expect(screen.getByText('Updates')).toBeInTheDocument()
    expect(screen.getByText('MCP Server')).toBeInTheDocument()
    expect(screen.getByText('License')).toBeInTheDocument()
    expect(screen.getByText('Developer')).toBeInTheDocument()
  })

  it('renders setting descriptions', () => {
    render(<SettingsPanel />)
    expect(screen.getByText('Choose the application color theme')).toBeInTheDocument()
    expect(screen.getByText('Enable UI transition animations')).toBeInTheDocument()
    expect(screen.getByText('Default port for new projects (1-65535)')).toBeInTheDocument()
  })
})
```

**Step 2: Run the test**

Run: `pnpm test -- --run src/features/settings/__tests__/SettingsPanel.test.tsx`
Expected: All 3 tests pass

**Step 3: Commit**

```bash
git add src/features/settings/__tests__/SettingsPanel.test.tsx
git commit -m "test(settings): add SettingsPanel render tests"
```

---

### Task 5: Final verification

**Step 1: Run all tests**

Run: `pnpm test -- --run`
Expected: All tests pass (no regressions)

**Step 2: Run type check**

Run: `pnpm build`
Expected: Build succeeds with no type errors

**Step 3: Manual smoke test**

Run: `pnpm dev`

Verify:
1. Click Settings in sidebar -- full-width page, no inspector
2. Click Endpoints -- inspector returns
3. Toggle a switch (e.g. animations) -- persists after page reload
4. Change theme via select dropdown -- applies immediately
5. Change MCP logging mode -- persists
6. Enter a port number -- persists
7. License section shows plan status
8. Terminal panel still works when settings is active
