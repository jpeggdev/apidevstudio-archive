# Tunnel Management Panel Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Upgrade the tunnel sidebar item and main view to show provider selection with cloudflared auto-download, running status card, and sidebar icon coloring.

**Architecture:** Rewrite `TunnelPanel` as `TunnelMainView` routed from `MainPanels`. Sidebar icon reads tunnel store for amber coloring when running. Store gains cloudflared download state.

**Tech Stack:** React 19, Zustand, Tailwind CSS, Lucide icons, existing Tauri IPC bridge

---

### Task 1: Add cloudflared download state to tunnel store

**Files:**
- Modify: `src/shared/stores/tunnelStore.ts`

**Step 1: Add new state fields and actions**

Add `cloudflaredDownloaded`, `downloading`, `checkCloudflaredDownloaded`, and `downloadAndStart` to the store:

```ts
// Add to TunnelState interface:
cloudflaredDownloaded: boolean
downloading: boolean
checkCloudflaredDownloaded: () => Promise<void>
downloadAndStart: (projectId: string, port: number) => Promise<void>
```

```ts
// Add to create() initial state:
cloudflaredDownloaded: false,
downloading: false,
```

```ts
// Add actions:
checkCloudflaredDownloaded: async () => {
  try {
    const downloaded = await tunnelCommands.isCloudflaredDownloaded()
    set({ cloudflaredDownloaded: downloaded })
  } catch {
    // Detection failed
  }
},

downloadAndStart: async (projectId, port) => {
  set({ downloading: true })
  try {
    await tunnelCommands.downloadCloudflared()
    set({ cloudflaredDownloaded: true, downloading: false })
    const info = await tunnelCommands.start(projectId, port, 'cloudflared')
    set({
      isRunning: true,
      publicUrl: info.public_url,
      provider: info.provider,
    })
  } catch (e) {
    console.error('Failed to download/start cloudflared:', e)
    set({ downloading: false })
  }
},
```

**Step 2: Filter localtunnel from detectProviders**

In the existing `detectProviders` action, remove localtunnel from the providers array:

```ts
// Change this line:
if (detected.localtunnel) providers.push('localtunnel')
// To: (delete the line entirely)
```

**Step 3: Commit**

```bash
git add src/shared/stores/tunnelStore.ts
git commit -m "feat(tunnel): add cloudflared download state to tunnel store"
```

---

### Task 2: Create TunnelMainView component

**Files:**
- Create: `src/features/tunnel/tunnel-main-view.tsx`

**Step 1: Create the component**

The component has two top-level states: running (status card) and idle (provider selection). It reads from the tunnel store and project/server stores.

```tsx
import { useEffect } from 'react'
import { Globe, Copy, ExternalLink, Square, Play, Download, Loader2 } from 'lucide-react'
import { useTunnelStore } from '@/shared/stores/tunnelStore'
import { useProjectStore, useServerStore } from '@/shared/stores'
import { Button } from '@/shared/components/ui/button'

export function TunnelMainView() {
  const isRunning = useTunnelStore((s) => s.isRunning)
  const publicUrl = useTunnelStore((s) => s.publicUrl)
  const provider = useTunnelStore((s) => s.provider)
  const availableProviders = useTunnelStore((s) => s.availableProviders)
  const loading = useTunnelStore((s) => s.loading)
  const downloading = useTunnelStore((s) => s.downloading)
  const cloudflaredDownloaded = useTunnelStore((s) => s.cloudflaredDownloaded)
  const start = useTunnelStore((s) => s.start)
  const stop = useTunnelStore((s) => s.stop)
  const detectProviders = useTunnelStore((s) => s.detectProviders)
  const checkCloudflaredDownloaded = useTunnelStore((s) => s.checkCloudflaredDownloaded)
  const downloadAndStart = useTunnelStore((s) => s.downloadAndStart)
  const activeProject = useProjectStore((s) => s.activeProject)
  const serverPort = useServerStore((s) => s.port)

  useEffect(() => {
    detectProviders()
    checkCloudflaredDownloaded()
  }, [detectProviders, checkCloudflaredDownloaded])

  const ngrokAvailable = availableProviders.includes('ngrok')
  const cloudflaredAvailable = availableProviders.includes('cloudflared')
  const canStart = !!activeProject && !!serverPort && !loading

  function handleStop() {
    if (!activeProject) return
    stop(activeProject.id)
  }

  function handleStartCloudflared() {
    if (!activeProject || !serverPort) return
    if (cloudflaredDownloaded || cloudflaredAvailable) {
      start(activeProject.id, serverPort, 'cloudflared')
    } else {
      downloadAndStart(activeProject.id, serverPort)
    }
  }

  function handleStartNgrok() {
    if (!activeProject || !serverPort) return
    start(activeProject.id, serverPort, 'ngrok')
  }

  function copyUrl() {
    if (publicUrl) navigator.clipboard.writeText(publicUrl)
  }

  function openUrl() {
    if (publicUrl) window.open(publicUrl, '_blank')
  }

  if (isRunning && publicUrl) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-bg-surface p-6">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-green-500" />
            <span className="text-[13px] font-semibold text-text-0">Running</span>
            {provider && (
              <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                {provider}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 rounded border border-border bg-bg-raised px-3 py-2">
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-accent">
              {publicUrl}
            </span>
            <button
              type="button"
              onClick={copyUrl}
              className="shrink-0 text-text-2 hover:text-text-0"
              aria-label="Copy URL"
            >
              <Copy size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={openUrl}
              className="shrink-0 text-text-2 hover:text-text-0"
              aria-label="Open in browser"
            >
              <ExternalLink size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1 text-[11px] text-text-2">
            <p>Port: {serverPort}</p>
          </div>

          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={handleStop}
            disabled={loading}
          >
            <Square size={14} aria-hidden="true" />
            Stop Tunnel
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        {/* Cloudflared section */}
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-text-0">Cloudflared</h3>
            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
              Recommended
            </span>
          </div>
          <p className="text-[11px] text-text-2">
            Free, no account needed. We'll download it for you.
          </p>
          {downloading ? (
            <Button variant="outline" size="sm" disabled>
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              Downloading...
            </Button>
          ) : cloudflaredDownloaded || cloudflaredAvailable ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartCloudflared}
              disabled={!canStart}
            >
              <Play size={14} aria-hidden="true" />
              Start Tunnel
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartCloudflared}
              disabled={!canStart}
            >
              <Download size={14} aria-hidden="true" />
              Download & Start
            </Button>
          )}
        </section>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[11px] text-text-3">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        {/* Ngrok section */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-text-0">Ngrok</h3>
          <p className="text-[11px] text-text-2">
            Use your existing ngrok installation.
          </p>
          {ngrokAvailable ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartNgrok}
              disabled={!canStart}
            >
              <Play size={14} aria-hidden="true" />
              Start Tunnel
            </Button>
          ) : (
            <p className="text-[11px] text-text-3">
              Not detected -- install ngrok and ensure it's on your PATH.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add src/features/tunnel/tunnel-main-view.tsx
git commit -m "feat(tunnel): create TunnelMainView component"
```

---

### Task 3: Route tunnel section to TunnelMainView

**Files:**
- Modify: `src/app/MainPanels.tsx`

**Step 1: Add import**

Add at the top with other imports:

```ts
import { TunnelMainView } from '@/features/tunnel/tunnel-main-view'
```

**Step 2: Add route case**

In `MainViewContent()`, add before the fallback `return`:

```tsx
if (activeSection === 'tunnel') {
  return <TunnelMainView />
}
```

**Step 3: Commit**

```bash
git add src/app/MainPanels.tsx
git commit -m "feat(tunnel): route tunnel section to TunnelMainView"
```

---

### Task 4: Color the sidebar tunnel icon when running

**Files:**
- Modify: `src/app/Sidebar.tsx`

**Step 1: Import tunnel store**

Add to imports:

```ts
import { useTunnelStore } from '@/shared/stores/tunnelStore'
```

**Step 2: Update CollapsedRailButton**

Add a tunnel-specific color override. Inside `CollapsedRailButton`, after `const Icon = item.icon`:

```ts
const tunnelRunning = useTunnelStore((s) => s.isRunning)
const isTunnelActive = item.section === 'tunnel' && tunnelRunning
```

Then update the className for the button. Replace the existing ternary:

```tsx
className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
  isActive
    ? 'text-accent bg-accent-soft/50'
    : isTunnelActive
      ? 'text-amber-400 hover:text-amber-300 hover:bg-bg-hover'
      : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
}`}
```

**Step 3: Update ExpandedNavItem**

Same pattern. Inside `ExpandedNavItem`, after `const Icon = item.icon`:

```ts
const tunnelRunning = useTunnelStore((s) => s.isRunning)
const isTunnelActive = item.section === 'tunnel' && tunnelRunning
```

Replace the existing className ternary:

```tsx
className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${
  isActive
    ? 'text-accent bg-accent-soft/50'
    : isTunnelActive
      ? 'text-amber-400 hover:text-amber-300 hover:bg-bg-hover'
      : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
}`}
```

**Step 4: Commit**

```bash
git add src/app/Sidebar.tsx
git commit -m "feat(tunnel): color sidebar icon amber when tunnel is running"
```

---

### Task 5: Clean up old TunnelPanel

**Files:**
- Modify: `src/features/tunnel/TunnelPanel.tsx`

**Step 1: Check if TunnelPanel is imported anywhere**

Search for `TunnelPanel` imports. If it's only used by the old fallback in MainPanels (which we replaced), delete the file. If it's used elsewhere, leave it.

Expected: only the new `tunnel-main-view.tsx` exists. The old `TunnelPanel.tsx` should be safe to delete since it was never routed into `MainPanels` -- it was only rendered inline somewhere or as a standalone panel.

**Step 2: Delete if unused**

```bash
# Only if grep confirms no remaining imports:
git rm src/features/tunnel/TunnelPanel.tsx
git commit -m "chore(tunnel): remove unused TunnelPanel"
```

---

### Task 6: Verify

**Step 1: Build check**

```bash
pnpm build
```

Expected: no TypeScript errors, clean build.

**Step 2: Visual verification**

```bash
pnpm dev
```

Verify:
- Clicking "Tunnel" in sidebar shows the new TunnelMainView
- Cloudflared section shows "Download & Start" or "Start Tunnel" depending on detection
- Ngrok section shows detection status
- When a tunnel is started, the status card appears with URL, copy, open buttons
- Sidebar tunnel icon turns amber when tunnel is running, returns to default when stopped

**Step 3: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix(tunnel): address verification issues"
```
