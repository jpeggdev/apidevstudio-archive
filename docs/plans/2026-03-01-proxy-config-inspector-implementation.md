# Proxy Config Inspector Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Rewrite ProxyConfigPanel as the full inspector content for proxy endpoints, with all ProxyConfig fields covered and shadcn Switch replacing custom toggles.

**Architecture:** When a proxy endpoint is selected, `EndpointConfig` renders `ProxyConfigPanel` directly (skipping its tabbed layout). ProxyConfigPanel is a single scrollable form with grouped sections covering all ProxyConfig fields. Same debounced auto-save pattern as MockConfigPanel.

**Tech Stack:** React 19, shadcn/ui (Input, Select, Switch, Label, ScrollArea), Zustand

**Design doc:** `docs/plans/2026-03-01-proxy-config-inspector-design.md`

---

### Task 1: Route proxy endpoints to ProxyConfigPanel in EndpointConfig

**Files:**
- Modify: `src/features/endpoints/EndpointConfig.tsx`

**Step 1: Add proxy branch in EndpointConfig**

Add an import for `ProxyConfigPanel` and a second early-return branch for proxy endpoints, following the same pattern as the mock branch.

```tsx
// Add import at top (after MockConfigPanel import):
import { ProxyConfigPanel } from './ProxyConfigPanel'

// After the mock branch (line 76), add:
if (endpoint.endpoint_type === 'proxy') {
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
      <ProxyConfigPanel endpoint={endpoint} />
    </div>
  )
}
```

**Step 2: Verify it compiles**

Run: `pnpm build 2>&1 | head -20`
Expected: No errors

**Step 3: Commit**

```bash
git add src/features/endpoints/EndpointConfig.tsx
git commit -m "feat(endpoints): route proxy endpoints to ProxyConfigPanel in inspector"
```

---

### Task 2: Rewrite ProxyConfigPanel with shadcn Switch and missing fields

**Files:**
- Modify: `src/features/endpoints/ProxyConfigPanel.tsx`

**Step 1: Rewrite ProxyConfigPanel**

Replace the entire file. Key changes from the old version:
- Replace custom `ToggleRow` with shadcn `Switch` + `Label`
- Add `preserve_host_header` toggle
- Add `max_redirects` input (conditional on `follow_redirects`)
- `update` uses `useCallback` with functional `setLocal`
- Panel fills parent height with `ScrollArea`
- Unsaved indicator in top bar
- Remove `ToggleRow` helper function

```tsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Switch } from '@/shared/components/ui/switch'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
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

  const update = useCallback((patch: Partial<ProxyConfig>) => {
    setLocal((prev) => {
      const updated = { ...prev, ...patch }
      setDirty(true)
      save(updated)
      return updated
    })
  }, [save])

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
    <div className="flex min-h-0 flex-1 flex-col">
      {dirty && (
        <div className="flex shrink-0 items-center px-4 pt-2">
          <span className="ml-auto text-[10px] text-yellow-500">Unsaved</span>
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 p-4">
          {/* Target & Mode */}
          <div className="space-y-2">
            <Label className="text-[11px]">Target URL</Label>
            <Input
              value={local.target_url}
              onChange={(e) => update({ target_url: e.target.value })}
              placeholder="https://api.example.com"
            />
          </div>

          <div className="flex gap-4">
            <div className="flex-1 space-y-2">
              <Label className="text-[11px]">Mode</Label>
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
            <div className="w-28 space-y-2">
              <Label className="text-[11px]">Timeout (ms)</Label>
              <Input
                className="h-8 text-sm"
                type="number"
                min={0}
                value={local.timeout}
                onChange={(e) => update({ timeout: Number(e.target.value) })}
              />
            </div>
          </div>

          {/* Authentication */}
          <div className="space-y-2">
            <Label className="text-[11px]">Authentication</Label>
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
              <Label className="text-[11px]">Bearer Token</Label>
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
              <div className="flex-1 space-y-2">
                <Label className="text-[11px]">Username</Label>
                <Input
                  value={local.auth.username}
                  onChange={(e) => {
                    const current = local.auth as { type: 'basic'; username: string; password: string }
                    update({ auth: { type: 'basic', username: e.target.value, password: current.password } })
                  }}
                />
              </div>
              <div className="flex-1 space-y-2">
                <Label className="text-[11px]">Password</Label>
                <Input
                  type="password"
                  value={local.auth.password}
                  onChange={(e) => {
                    const current = local.auth as { type: 'basic'; username: string; password: string }
                    update({ auth: { type: 'basic', username: current.username, password: e.target.value } })
                  }}
                />
              </div>
            </div>
          )}

          {local.auth?.type === 'api_key' && (
            <div className="flex gap-2">
              <div className="flex-1 space-y-2">
                <Label className="text-[11px]">Header Name</Label>
                <Input
                  value={local.auth.header_name}
                  onChange={(e) => {
                    const current = local.auth as { type: 'api_key'; header_name: string; token: string }
                    update({ auth: { type: 'api_key', header_name: e.target.value, token: current.token } })
                  }}
                />
              </div>
              <div className="flex-1 space-y-2">
                <Label className="text-[11px]">API Key</Label>
                <Input
                  type="password"
                  value={local.auth.token}
                  onChange={(e) => {
                    const current = local.auth as { type: 'api_key'; header_name: string; token: string }
                    update({ auth: { type: 'api_key', header_name: current.header_name, token: e.target.value } })
                  }}
                />
              </div>
            </div>
          )}

          {/* Path Rewrite */}
          <div className="space-y-2">
            <Label className="text-[11px]">Path Rewrite</Label>
            <Input
              value={local.path_rewrite ?? ''}
              onChange={(e) =>
                update({ path_rewrite: e.target.value || null })
              }
              placeholder="/api/v2 (optional)"
            />
          </div>

          {/* Request Options */}
          <div className="space-y-3">
            <Label className="text-[11px]">Request Options</Label>
            <div className="flex items-center gap-2">
              <Switch
                id="record-responses"
                checked={local.record_responses}
                onCheckedChange={(checked) => update({ record_responses: checked })}
              />
              <Label htmlFor="record-responses" className="text-[11px]">Record Responses</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="change-origin"
                checked={local.change_origin}
                onCheckedChange={(checked) => update({ change_origin: checked })}
              />
              <Label htmlFor="change-origin" className="text-[11px]">Change Origin</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="preserve-host"
                checked={local.preserve_host_header}
                onCheckedChange={(checked) => update({ preserve_host_header: checked })}
              />
              <Label htmlFor="preserve-host" className="text-[11px]">Preserve Host Header</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="follow-redirects"
                checked={local.follow_redirects}
                onCheckedChange={(checked) => update({ follow_redirects: checked })}
              />
              <Label htmlFor="follow-redirects" className="text-[11px]">Follow Redirects</Label>
            </div>
            {local.follow_redirects && (
              <div className="w-28 space-y-2 pl-10">
                <Label className="text-[11px]">Max Redirects</Label>
                <Input
                  className="h-8 text-sm"
                  type="number"
                  min={1}
                  max={20}
                  value={local.max_redirects}
                  onChange={(e) => update({ max_redirects: Number(e.target.value) })}
                />
              </div>
            )}
          </div>

          {/* Mock Replay (conditional) */}
          {local.mode === 'mock' && (
            <div className="space-y-2">
              <Label className="text-[11px]">Mock Selection</Label>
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
      </ScrollArea>
    </div>
  )
}
```

**Step 2: Verify it compiles**

Run: `pnpm build 2>&1 | head -20`
Expected: No errors

**Step 3: Commit**

```bash
git add src/features/endpoints/ProxyConfigPanel.tsx
git commit -m "feat(endpoints): rewrite ProxyConfigPanel with Switch, add missing fields"
```

---

### Task 3: Write tests for ProxyConfigPanel

**Files:**
- Create: `src/features/endpoints/__tests__/proxy-config-panel.test.tsx`

**Step 1: Write rendering and interaction tests**

Test the key behaviors: form fields render, auth type switching shows conditional fields, follow redirects shows max redirects, debounced save.

```tsx
// src/features/endpoints/__tests__/proxy-config-panel.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProxyConfigPanel } from '../ProxyConfigPanel'
import type { Endpoint, ProxyConfig } from '@/shared/types'

const mockUpdateEndpoint = vi.fn()

vi.mock('@/shared/stores', () => ({
  useEndpointStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ updateEndpoint: mockUpdateEndpoint }),
}))

const mockConfig: ProxyConfig = {
  target_url: 'https://api.example.com',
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

const mockEndpoint: Endpoint = {
  id: 'ep-1',
  project_id: 'proj-1',
  endpoint_type: 'proxy',
  name: 'Proxy Test',
  path: '/api/proxy',
  method: 'GET',
  enabled: true,
  config: mockConfig,
  operation_id: null,
  folder_path: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('ProxyConfigPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders target URL and timeout fields', () => {
    render(<ProxyConfigPanel endpoint={mockEndpoint} />)
    expect(screen.getByDisplayValue('https://api.example.com')).toBeInTheDocument()
    expect(screen.getByDisplayValue('30000')).toBeInTheDocument()
  })

  it('shows max redirects when follow redirects is on', () => {
    render(<ProxyConfigPanel endpoint={mockEndpoint} />)
    expect(screen.getByDisplayValue('5')).toBeInTheDocument()
  })

  it('hides max redirects when follow redirects is off', () => {
    const noRedirects: Endpoint = {
      ...mockEndpoint,
      config: { ...mockConfig, follow_redirects: false },
    }
    render(<ProxyConfigPanel endpoint={noRedirects} />)
    expect(screen.queryByDisplayValue('5')).not.toBeInTheDocument()
  })

  it('hides mock selection when mode is live', () => {
    render(<ProxyConfigPanel endpoint={mockEndpoint} />)
    expect(screen.queryByText('Mock Selection')).not.toBeInTheDocument()
  })

  it('debounce-saves config changes after 1s', () => {
    vi.useFakeTimers()
    render(<ProxyConfigPanel endpoint={mockEndpoint} />)

    const timeoutInput = screen.getByDisplayValue('30000')
    fireEvent.change(timeoutInput, { target: { value: '5000' } })

    expect(mockUpdateEndpoint).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(mockUpdateEndpoint).toHaveBeenCalledWith('ep-1', {
      config: expect.objectContaining({ timeout: 5000 }),
    })
    vi.useRealTimers()
  })
})
```

**Step 2: Run tests**

Run: `pnpm test -- src/features/endpoints/__tests__/proxy-config-panel.test.tsx`
Expected: All tests pass

**Step 3: Commit**

```bash
git add src/features/endpoints/__tests__/proxy-config-panel.test.tsx
git commit -m "test(endpoints): add ProxyConfigPanel rendering and interaction tests"
```

---

### Task 4: Final verification

**Step 1: Run full test suite**

Run: `pnpm test`
Expected: All tests pass

**Step 2: Run production build**

Run: `pnpm build`
Expected: No errors

**Step 3: Commit if any cleanup was needed**

```bash
git add -u
git commit -m "chore(endpoints): clean up after ProxyConfigPanel rewrite"
```
