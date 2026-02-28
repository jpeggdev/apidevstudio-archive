# Recordings Feature Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Build the recordings UI -- view captured request/response sessions, replay sessions, and generate mock endpoints from recorded traffic.

**Architecture:** Custom expandable list in Main View (sessions > requests), detail/actions in Inspector. Zustand store with two-level selection (session + recording) and lazy-loaded session recordings. All IPC commands already exist.

**Tech Stack:** React 19, Zustand 5, shadcn/ui (context-menu, dialog, tabs, scroll-area, badge, button), Tailwind CSS 4, Vitest

---

### Task 1: Install shadcn context-menu component

Context menus don't exist in the project yet. We need them for right-click actions on sessions and recordings.

**Files:**
- Create: `src/shared/components/ui/context-menu.tsx` (via shadcn CLI)

**Step 1: Install the component**

Run: `pnpm dlx shadcn@latest add context-menu`

**Step 2: Verify it exists**

Run: `ls src/shared/components/ui/context-menu.tsx`
Expected: file exists

**Step 3: Commit**

```bash
git add src/shared/components/ui/context-menu.tsx
git commit -m "chore: add shadcn context-menu component"
```

---

### Task 2: Expand recordingStore

The existing store only has `sessions`, `loading`, `load()`, and a stub `addCapture()`. Expand it to support two-level selection, expandable sessions with lazy-loaded recordings, and delete actions.

**Files:**
- Modify: `src/shared/stores/recordingStore.ts`
- Create: `src/shared/stores/__tests__/recordingStore.test.ts`

**Step 1: Write the failing tests**

```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useRecordingStore } from '../recordingStore'

// Mock the IPC layer
vi.mock('@/services/tauri', () => ({
  recordingCommands: {
    getSessions: vi.fn().mockResolvedValue([]),
    getSessionRecordings: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue(undefined),
    deleteAll: vi.fn().mockResolvedValue(undefined),
  },
}))

describe('recordingStore', () => {
  beforeEach(() => {
    useRecordingStore.setState({
      sessions: [],
      sessionRecordings: {},
      selectedSessionId: null,
      selectedRecordingId: null,
      expandedSessionIds: new Set(),
      loading: false,
    })
  })

  it('selectSession sets session and clears recording', () => {
    useRecordingStore.getState().selectSession('s1')
    const state = useRecordingStore.getState()
    expect(state.selectedSessionId).toBe('s1')
    expect(state.selectedRecordingId).toBe(null)
  })

  it('selectRecording sets both session and recording', () => {
    useRecordingStore.getState().selectRecording('s1', 'r1')
    const state = useRecordingStore.getState()
    expect(state.selectedSessionId).toBe('s1')
    expect(state.selectedRecordingId).toBe('r1')
  })

  it('expandSession adds to expanded set', async () => {
    await useRecordingStore.getState().expandSession('s1')
    expect(useRecordingStore.getState().expandedSessionIds.has('s1')).toBe(true)
  })

  it('collapseSession removes from expanded set', async () => {
    await useRecordingStore.getState().expandSession('s1')
    useRecordingStore.getState().collapseSession('s1')
    expect(useRecordingStore.getState().expandedSessionIds.has('s1')).toBe(false)
  })

  it('expandSession fetches recordings if not cached', async () => {
    const { recordingCommands } = await import('@/services/tauri')
    await useRecordingStore.getState().expandSession('s1')
    expect(recordingCommands.getSessionRecordings).toHaveBeenCalledWith('s1')
  })

  it('expandSession skips fetch if already cached', async () => {
    const { recordingCommands } = await import('@/services/tauri')
    useRecordingStore.setState({
      sessionRecordings: { s1: [] },
    })
    await useRecordingStore.getState().expandSession('s1')
    expect(recordingCommands.getSessionRecordings).not.toHaveBeenCalled()
  })
})
```

**Step 2: Run tests to verify they fail**

Run: `pnpm test src/shared/stores/__tests__/recordingStore.test.ts`
Expected: FAIL -- missing state fields and actions

**Step 3: Implement the expanded store**

Replace `src/shared/stores/recordingStore.ts` with:

```typescript
import { create } from 'zustand'
import { recordingCommands } from '@/services/tauri'
import type { RecordingSession, ApiRequest } from '@/shared/types'

interface RecordingState {
  sessions: RecordingSession[]
  sessionRecordings: Record<string, ApiRequest[]>
  selectedSessionId: string | null
  selectedRecordingId: string | null
  expandedSessionIds: Set<string>
  loading: boolean

  load: (projectId: string) => Promise<void>
  selectSession: (sessionId: string) => void
  selectRecording: (sessionId: string, recordingId: string) => void
  expandSession: (sessionId: string) => Promise<void>
  collapseSession: (sessionId: string) => void
  deleteSession: (sessionId: string) => Promise<void>
  deleteRecording: (id: string, sessionId: string) => Promise<void>
}

export const useRecordingStore = create<RecordingState>((set, get) => ({
  sessions: [],
  sessionRecordings: {},
  selectedSessionId: null,
  selectedRecordingId: null,
  expandedSessionIds: new Set(),
  loading: false,

  load: async (projectId) => {
    set({ loading: true })
    try {
      const sessions = await recordingCommands.getSessions(projectId)
      set({ sessions, loading: false })
    } catch (e) {
      console.error('Failed to load recording sessions:', e)
      set({ loading: false })
    }
  },

  selectSession: (sessionId) => set({
    selectedSessionId: sessionId,
    selectedRecordingId: null,
  }),

  selectRecording: (sessionId, recordingId) => set({
    selectedSessionId: sessionId,
    selectedRecordingId: recordingId,
  }),

  expandSession: async (sessionId) => {
    const { expandedSessionIds, sessionRecordings } = get()
    const next = new Set(expandedSessionIds)
    next.add(sessionId)
    set({ expandedSessionIds: next })

    if (!sessionRecordings[sessionId]) {
      try {
        const recordings = await recordingCommands.getSessionRecordings(sessionId)
        set((s) => ({
          sessionRecordings: { ...s.sessionRecordings, [sessionId]: recordings },
        }))
      } catch (e) {
        console.error('Failed to load session recordings:', e)
      }
    }
  },

  collapseSession: (sessionId) => {
    const next = new Set(get().expandedSessionIds)
    next.delete(sessionId)
    set({ expandedSessionIds: next })
  },

  deleteSession: async (sessionId) => {
    await recordingCommands.deleteAll(sessionId)
    set((s) => {
      const { [sessionId]: _, ...rest } = s.sessionRecordings
      const next = new Set(s.expandedSessionIds)
      next.delete(sessionId)
      return {
        sessions: s.sessions.filter((sess) => sess.session_id !== sessionId),
        sessionRecordings: rest,
        expandedSessionIds: next,
        selectedSessionId: s.selectedSessionId === sessionId ? null : s.selectedSessionId,
        selectedRecordingId: s.selectedSessionId === sessionId ? null : s.selectedRecordingId,
      }
    })
  },

  deleteRecording: async (id, sessionId) => {
    await recordingCommands.delete(id)
    set((s) => ({
      sessionRecordings: {
        ...s.sessionRecordings,
        [sessionId]: (s.sessionRecordings[sessionId] ?? []).filter((r) => r.id !== id),
      },
      selectedRecordingId: s.selectedRecordingId === id ? null : s.selectedRecordingId,
    }))
  },
}))
```

**Step 4: Run tests to verify they pass**

Run: `pnpm test src/shared/stores/__tests__/recordingStore.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/shared/stores/recordingStore.ts src/shared/stores/__tests__/recordingStore.test.ts
git commit -m "feat(recordings): expand store with selection, expand/collapse, delete"
```

---

### Task 3: Wire recording-capture event

**Files:**
- Modify: `src/app/useEventSubscriptions.ts`

**Step 1: Add the event subscription**

Add to the `subscribe()` function, after the existing `listen` calls:

```typescript
await listen('recording-capture', () => {
  const projectId = useProjectStore.getState().activeProject?.id
  if (projectId) useRecordingStore.getState().load(projectId)
})
```

Add imports at top:

```typescript
import { useRecordingStore, useProjectStore } from '@/shared/stores'
```

Note: `useProjectStore` may already be imported via another path. Check existing imports.

**Step 2: Verify build passes**

Run: `pnpm build`
Expected: success

**Step 3: Commit**

```bash
git add src/app/useEventSubscriptions.ts
git commit -m "feat(recordings): wire recording-capture event subscription"
```

---

### Task 4: RecordingListView component

The main view content when "Recordings" is active. Custom expandable session list with nested request rows.

**Files:**
- Create: `src/features/recordings/RecordingListView.tsx`
- Modify: `src/app/MainPanels.tsx` (add to MainViewContent)

**Step 1: Create RecordingListView**

```typescript
import { ChevronRight, ChevronDown, Trash2 } from 'lucide-react'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { Button } from '@/shared/components/ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/components/ui/tooltip'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/shared/components/ui/context-menu'
import { MethodBadge } from '@/features/inspector/badges'
import { useRecordingStore } from '@/shared/stores'

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString()
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function SessionRow({ session }: { session: import('@/shared/types').RecordingSession }) {
  const selectedSessionId = useRecordingStore((s) => s.selectedSessionId)
  const expandedSessionIds = useRecordingStore((s) => s.expandedSessionIds)
  const selectSession = useRecordingStore((s) => s.selectSession)
  const expandSession = useRecordingStore((s) => s.expandSession)
  const collapseSession = useRecordingStore((s) => s.collapseSession)
  const deleteSession = useRecordingStore((s) => s.deleteSession)
  const sessionRecordings = useRecordingStore((s) => s.sessionRecordings[session.session_id])
  const selectRecording = useRecordingStore((s) => s.selectRecording)
  const selectedRecordingId = useRecordingStore((s) => s.selectedRecordingId)
  const deleteRecording = useRecordingStore((s) => s.deleteRecording)

  const isExpanded = expandedSessionIds.has(session.session_id)
  const isSelected = selectedSessionId === session.session_id

  function toggleExpand(e: React.MouseEvent) {
    e.stopPropagation()
    if (isExpanded) {
      collapseSession(session.session_id)
    } else {
      expandSession(session.session_id)
    }
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div>
          <button
            type="button"
            onClick={() => { selectSession(session.session_id); if (!isExpanded) expandSession(session.session_id) }}
            className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] transition-colors ${
              isSelected && !useRecordingStore.getState().selectedRecordingId
                ? 'bg-accent/10 text-accent'
                : 'text-text-1 hover:bg-bg-hover'
            }`}
          >
            <button type="button" onClick={toggleExpand} className="shrink-0 text-text-2 hover:text-text-0">
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            <span className="truncate">{formatDate(session.first_timestamp)}</span>
            <span className="ml-auto shrink-0 rounded-full bg-bg-raised px-1.5 text-[10px] text-text-2">
              {session.request_count} req
            </span>
          </button>

          {isExpanded && sessionRecordings && sessionRecordings.map((rec) => (
            <ContextMenu key={rec.id}>
              <ContextMenuTrigger asChild>
                <button
                  type="button"
                  onClick={() => selectRecording(session.session_id, rec.id)}
                  className={`flex w-full items-center gap-2 rounded py-1 pl-8 pr-2 text-left text-[11px] transition-colors ${
                    selectedRecordingId === rec.id
                      ? 'bg-accent/10 text-accent'
                      : 'text-text-1 hover:bg-bg-hover'
                  }`}
                >
                  <MethodBadge method={rec.method} />
                  <span className="min-w-0 truncate">{rec.path}</span>
                  <span className="ml-auto shrink-0 font-mono text-[10px] text-text-2">
                    {rec.status_code}
                  </span>
                </button>
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ContextMenuItem onClick={() => deleteRecording(rec.id, session.session_id)}>
                  Delete Recording
                </ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          ))}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => deleteSession(session.session_id)}>
          Delete Session
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

export function RecordingListView() {
  const sessions = useRecordingStore((s) => s.sessions)
  const loading = useRecordingStore((s) => s.loading)

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-text-2">
        Loading...
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-2">
          Recordings
        </span>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="px-1 py-1">
          {sessions.length === 0 ? (
            <div className="px-3 py-6 text-center text-[12px] text-text-2">
              No recording sessions
            </div>
          ) : (
            sessions.map((session) => (
              <SessionRow key={session.session_id} session={session} />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
```

**Step 2: Wire into MainViewContent**

In `src/app/MainPanels.tsx`, add import:

```typescript
import { RecordingListView } from '@/features/recordings/RecordingListView'
```

Add case in `MainViewContent` before the default return:

```typescript
if (activeSection === 'recordings') {
  return <RecordingListView />
}
```

**Step 3: Verify build passes**

Run: `pnpm build`
Expected: success

**Step 4: Commit**

```bash
git add src/features/recordings/RecordingListView.tsx src/app/MainPanels.tsx
git commit -m "feat(recordings): add RecordingListView with expandable sessions"
```

---

### Task 5: RecordingDetailView component

The inspector content when "Recordings" is active. Shows session summary or full request/response detail.

**Files:**
- Create: `src/features/recordings/RecordingDetailView.tsx`
- Modify: `src/features/inspector/InspectorPanel.tsx` (add recordings case)

**Step 1: Create RecordingDetailView**

```typescript
import { useRecordingStore } from '@/shared/stores'
import { DetailPanel, DetailEmptyState } from '@/shared/components/DetailPanel'
import { MethodBadge, StatusBadge } from '@/features/inspector/badges'
import { ScrollArea } from '@/shared/components/ui/scroll-area'
import { Button } from '@/shared/components/ui/button'

function SessionSummary({ sessionId }: { sessionId: string }) {
  const session = useRecordingStore((s) =>
    s.sessions.find((sess) => sess.session_id === sessionId)
  )

  if (!session) return <DetailEmptyState message="Session not found" />

  return (
    <DetailPanel title="Session" subtitle={`${session.request_count} requests`}>
      <div className="space-y-4 p-4 text-[12px]">
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-2">Time Range</div>
          <div className="text-text-1">
            {new Date(session.first_timestamp).toLocaleString()} &mdash;{' '}
            {new Date(session.last_timestamp).toLocaleString()}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-2">Endpoints</div>
          <div className="text-text-1">{session.endpoint_ids.length} endpoint(s)</div>
        </div>
      </div>
    </DetailPanel>
  )
}

function KeyValueTable({ data, label }: { data: Record<string, string> | null; label: string }) {
  if (!data || Object.keys(data).length === 0) return null
  return (
    <div>
      <div className="mb-1 text-[10px] font-semibold uppercase text-text-2">{label}</div>
      <div className="rounded border border-border bg-bg-raised">
        {Object.entries(data).map(([key, value]) => (
          <div key={key} className="flex border-b border-border last:border-0">
            <span className="w-1/3 shrink-0 px-2 py-1 font-mono text-[11px] font-medium text-text-1">{key}</span>
            <span className="min-w-0 break-all px-2 py-1 font-mono text-[11px] text-text-2">{value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function BodyBlock({ body, label }: { body: string | null; label: string }) {
  if (!body) return null
  return (
    <div>
      <div className="mb-1 text-[10px] font-semibold uppercase text-text-2">{label}</div>
      <pre className="max-h-[300px] overflow-auto whitespace-pre-wrap rounded border border-border bg-bg-raised p-2 font-mono text-[11px] text-text-1">
        {body}
      </pre>
    </div>
  )
}

function RecordingDetail({ recordingId, sessionId }: { recordingId: string; sessionId: string }) {
  const recording = useRecordingStore((s) =>
    s.sessionRecordings[sessionId]?.find((r) => r.id === recordingId)
  )
  const deleteRecording = useRecordingStore((s) => s.deleteRecording)

  if (!recording) return <DetailEmptyState message="Recording not found" />

  return (
    <DetailPanel
      title={recording.path}
      subtitle={`${recording.method} ${recording.status_code}`}
    >
      <ScrollArea className="h-full">
        <div className="space-y-4 p-4 text-[12px]">
          <div className="flex items-center gap-2">
            <MethodBadge method={recording.method} />
            <span className="font-mono text-text-1">{recording.path}</span>
            <StatusBadge code={recording.status_code} />
            {recording.duration != null && (
              <span className="ml-auto text-[11px] text-text-2">{recording.duration}ms</span>
            )}
          </div>

          <KeyValueTable data={recording.query} label="Query Params" />
          <KeyValueTable data={recording.headers} label="Request Headers" />
          <BodyBlock body={recording.body} label="Request Body" />
          <KeyValueTable data={recording.response_headers} label="Response Headers" />
          <BodyBlock body={recording.response_body} label="Response Body" />

          <div className="flex items-center gap-2 border-t border-border pt-3">
            <span className="text-[10px] text-text-2">
              {new Date(recording.timestamp).toLocaleString()}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto text-red hover:text-red"
              onClick={() => deleteRecording(recordingId, sessionId)}
            >
              Delete
            </Button>
          </div>
        </div>
      </ScrollArea>
    </DetailPanel>
  )
}

export function RecordingDetailView() {
  const selectedSessionId = useRecordingStore((s) => s.selectedSessionId)
  const selectedRecordingId = useRecordingStore((s) => s.selectedRecordingId)

  if (selectedRecordingId && selectedSessionId) {
    return <RecordingDetail recordingId={selectedRecordingId} sessionId={selectedSessionId} />
  }

  if (selectedSessionId) {
    return <SessionSummary sessionId={selectedSessionId} />
  }

  return <DetailEmptyState message="Select a session or recording" />
}
```

**Step 2: Wire into InspectorPanel**

In `src/features/inspector/InspectorPanel.tsx`, add import:

```typescript
import { RecordingDetailView } from '@/features/recordings/RecordingDetailView'
```

Add case before the feed case:

```typescript
if (activeSection === 'recordings') {
  return <RecordingDetailView />
}
```

**Step 3: Verify build passes**

Run: `pnpm build`
Expected: success

**Step 4: Commit**

```bash
git add src/features/recordings/RecordingDetailView.tsx src/features/inspector/InspectorPanel.tsx
git commit -m "feat(recordings): add RecordingDetailView with session summary and request detail"
```

---

### Task 6: ReplayDialog component

Modal for configuring and executing session replay.

**Files:**
- Create: `src/features/recordings/ReplayDialog.tsx`

**Step 1: Create ReplayDialog**

```typescript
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
import { recordingCommands } from '@/services/tauri'
import type { ReplayResult } from '@/services/tauri/recordings'
import { Loader2 } from 'lucide-react'

const SPEED_OPTIONS = [
  { label: '1x (real-time)', value: '1' },
  { label: '2x', value: '2' },
  { label: '5x', value: '5' },
  { label: '10x', value: '10' },
]

interface ReplayDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sessionId: string
}

export function ReplayDialog({ open, onOpenChange, sessionId }: ReplayDialogProps) {
  const [targetUrl, setTargetUrl] = useState('')
  const [speed, setSpeed] = useState('1')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<ReplayResult | null>(null)

  async function handleReplay() {
    setRunning(true)
    setResult(null)
    try {
      const res = await recordingCommands.replay({
        session_id: sessionId,
        target_url: targetUrl,
        speed: Number(speed),
        headers: {},
      })
      setResult(res)
    } catch (e) {
      console.error('Replay failed:', e)
    } finally {
      setRunning(false)
    }
  }

  function handleClose(open: boolean) {
    if (!running) {
      onOpenChange(open)
      if (!open) {
        setResult(null)
        setTargetUrl('')
        setSpeed('1')
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Replay Session</DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-2 text-[12px]">
            <div className="flex gap-4">
              <span className="text-text-2">Total: {result.total}</span>
              <span className="text-green">Passed: {result.completed - result.failed}</span>
              <span className="text-red">Failed: {result.failed}</span>
            </div>
            <div className="max-h-[200px] overflow-auto rounded border border-border bg-bg-raised p-2">
              {result.results.map((r) => (
                <div key={r.recording_id} className="flex items-center gap-2 py-0.5 text-[11px]">
                  <span className={r.success ? 'text-green' : 'text-red'}>
                    {r.success ? 'OK' : 'FAIL'}
                  </span>
                  <span className="font-mono">{r.method} {r.path}</span>
                  <span className="ml-auto text-text-2">{r.duration_ms}ms</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <Label htmlFor="target-url">Target URL</Label>
              <Input
                id="target-url"
                placeholder="https://api.example.com"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="speed">Speed</Label>
              <Select value={speed} onValueChange={setSpeed}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SPEED_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <DialogFooter>
          {result ? (
            <Button onClick={() => handleClose(false)}>Close</Button>
          ) : (
            <Button onClick={handleReplay} disabled={running || !targetUrl}>
              {running && <Loader2 size={14} className="mr-1 animate-spin" />}
              {running ? 'Replaying...' : 'Replay'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
```

**Step 2: Verify build passes**

Run: `pnpm build`
Expected: success

**Step 3: Commit**

```bash
git add src/features/recordings/ReplayDialog.tsx
git commit -m "feat(recordings): add ReplayDialog for session replay"
```

---

### Task 7: GenerateMockDialog component

Modal for generating a mock endpoint from recorded traffic.

**Files:**
- Create: `src/features/recordings/GenerateMockDialog.tsx`

**Step 1: Create GenerateMockDialog**

```typescript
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
import { Switch } from '@/shared/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select'
import { recordingCommands } from '@/services/tauri'
import { Loader2 } from 'lucide-react'
import type { HttpMethod } from '@/shared/types'

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']

interface GenerateMockDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  proxyEndpointId: string
}

export function GenerateMockDialog({ open, onOpenChange, proxyEndpointId }: GenerateMockDialogProps) {
  const [name, setName] = useState('')
  const [path, setPath] = useState('')
  const [method, setMethod] = useState<HttpMethod>('GET')
  const [disableProxy, setDisableProxy] = useState(false)
  const [saving, setSaving] = useState(false)

  async function handleGenerate() {
    setSaving(true)
    try {
      await recordingCommands.generateMock({
        proxy_endpoint_id: proxyEndpointId,
        mock_name: name,
        mock_path: path,
        mock_method: method,
        disable_proxy_after: disableProxy,
      })
      onOpenChange(false)
      setName('')
      setPath('')
      setMethod('GET')
      setDisableProxy(false)
    } catch (e) {
      console.error('Failed to generate mock:', e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate Mock from Recording</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="mock-name">Mock Name</Label>
            <Input
              id="mock-name"
              placeholder="e.g. Get Users Mock"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mock-path">Path</Label>
            <Input
              id="mock-path"
              placeholder="/api/users"
              value={path}
              onChange={(e) => setPath(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mock-method">Method</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as HttpMethod)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METHODS.map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="disable-proxy"
              checked={disableProxy}
              onCheckedChange={setDisableProxy}
            />
            <Label htmlFor="disable-proxy" className="text-[12px]">Disable proxy after generation</Label>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleGenerate} disabled={saving || !name || !path}>
            {saving && <Loader2 size={14} className="mr-1 animate-spin" />}
            {saving ? 'Generating...' : 'Generate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
```

**Step 2: Verify build passes**

Run: `pnpm build`
Expected: success

**Step 3: Commit**

```bash
git add src/features/recordings/GenerateMockDialog.tsx
git commit -m "feat(recordings): add GenerateMockDialog for mock generation"
```

---

### Task 8: Wire dialogs into context menus and detail views

Connect ReplayDialog and GenerateMockDialog to the context menus in RecordingListView and action buttons in RecordingDetailView.

**Files:**
- Modify: `src/features/recordings/RecordingListView.tsx`
- Modify: `src/features/recordings/RecordingDetailView.tsx`

**Step 1: Add dialog triggers to RecordingListView**

Add state and dialog renders to `RecordingListView`:
- `replaySessionId` / `setReplaySessionId` state for ReplayDialog
- `generateMockEndpointId` / `setGenerateMockEndpointId` state for GenerateMockDialog
- Add "Replay Session" and "Generate Mock" context menu items to session rows
- Add "Generate Mock" context menu item to recording rows
- Render both dialogs at the bottom of the component

**Step 2: Add action buttons to RecordingDetailView**

In `SessionSummary`, add Replay and Generate Mock buttons that open the same dialogs.
In `RecordingDetail`, add a Generate Mock button.

**Step 3: Verify build passes**

Run: `pnpm build`
Expected: success

**Step 4: Commit**

```bash
git add src/features/recordings/RecordingListView.tsx src/features/recordings/RecordingDetailView.tsx
git commit -m "feat(recordings): wire replay and generate-mock dialogs to UI"
```

---

### Task 9: Load recordings on project change

Ensure the recording store loads sessions when the active project changes.

**Files:**
- Modify: `src/shared/hooks/useStatePersistence.ts` or wherever project-change triggers store loads

**Step 1: Find where other stores load on project change**

Check `useStatePersistence.ts` or the AppShell to see how `endpointStore.load()`, `environmentStore.load()`, etc. are triggered on project change. Follow the same pattern for `recordingStore.load()`.

**Step 2: Add recordingStore.load call**

Follow the established pattern.

**Step 3: Verify build passes**

Run: `pnpm build`
Expected: success

**Step 4: Commit**

```bash
git add <modified files>
git commit -m "feat(recordings): load recording sessions on project change"
```

---

### Task 10: Final verification

**Step 1: Run full test suite**

Run: `pnpm test`
Expected: all tests pass

**Step 2: Run full build**

Run: `pnpm build`
Expected: success

**Step 3: Manual smoke test**

Run: `pnpm dev`

Verify:
1. Click "Recordings" in sidebar -- Main View shows empty state
2. Inspector shows "Select a session or recording"
3. No console errors
