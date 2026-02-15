# API Dev Studio — Frontend UI Design

This document describes the complete frontend design for API Dev Studio, a fresh React/TypeScript UI built on top of the existing Rust/Tauri backend. The backend (`crates/core`, `crates/cli`, `src-tauri`) from `C:/code/api-dev-studio/desktop` serves as reference.

Architecture specification source: `docs-internal/architecture/Frontend-Architexture.md` and `Backend-Architexture.md`.

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Desktop framework | Tauri 2.x (existing Rust backend as reference) |
| Frontend | React 19 + TypeScript 5.9 |
| Build | Vite 7 |
| Styling | Tailwind CSS v4 with CSS custom property design tokens |
| State management | Zustand |
| Flow editor | ReactFlow |
| Feed scrolling | react-window (virtualized list) |
| Tiling WM | Custom flex-based implementation |

---

## Project Structure — Feature-Sliced Architecture

```
src/
├── app/                          # App shell, providers, theme, event subscriptions
├── features/
│   ├── feed/                     # Request feed tile
│   ├── inspector/                # Request inspector tile
│   ├── terminal/                 # Integrated terminal tile
│   ├── endpoints/                # Endpoint CRUD and configuration
│   ├── flows/                    # Flow visualizer (ReactFlow) + flow management
│   ├── sidebar/                  # Sidebar + Activity Rail
│   ├── proxy/                    # Proxy endpoint config + recording
│   ├── webhooks/                 # Webhook endpoint config
│   ├── environments/             # Environment variable management
│   ├── import-export/            # Import/export flows
│   ├── settings/                 # App settings
│   ├── tunnel/                   # Tunnel management
│   ├── licensing/                # License activation/enforcement
│   ├── mcp/                      # MCP server controls
│   └── contracts/                # Contract validation
├── shared/
│   ├── components/               # Reusable UI primitives (buttons, badges, pills, titlebar, status bar)
│   ├── tiling/                   # Tiling window manager engine
│   ├── hooks/                    # Shared hooks (useIpc, useTheme, useToast, useKeyboard, etc.)
│   ├── stores/                   # Zustand stores
│   └── types/                    # Shared TypeScript types matching backend models
└── services/
    └── tauri/                    # Tauri IPC command wrappers (~70 commands, 16 categories)
```

Each feature is self-contained with its own components, hooks, and logic. The tiling WM is a shared primitive that features plug into via a tile registry.

---

## App Shell

The root layout matches the spec's CSS grid:

```
<App>                              # Theme provider, Zustand stores, event subscriptions
  <AppShell>                       # CSS Grid: 38px 1fr 26px / 48px 220px 1fr
    <Titlebar />                   # Row 1, full width
    <ActivityRail />               # Row 2, Col 1
    <Sidebar />                    # Row 2, Col 2
    <TilingContainer />            # Row 2, Col 3
    <StatusBar />                  # Row 3, full width
  </AppShell>
</App>
```

### Theme System

CSS custom properties defined on `[data-theme="dark"]` and `[data-theme="light"]` per the architecture spec. Tailwind configured to reference these tokens via `theme.extend`. The settings store holds the theme preference and applies the `data-theme` attribute. System preference detection via `prefers-color-scheme` media query as the default, overridden by explicit user choice.

### Tauri IPC Layer

`services/tauri/` contains typed wrappers for every IPC command, grouped by domain:

```typescript
// services/tauri/endpoints.ts
export const endpointCommands = {
  create: (data: CreateEndpoint) => invoke<Endpoint>('create_endpoint', data),
  list: (projectId: string) => invoke<Endpoint[]>('get_endpoints', { projectId }),
  // ...
}
```

All wrappers log breadcrumbs via a `trackCommand` wrapper around `invoke()`.

---

## Zustand Store Architecture

```
shared/stores/
├── projectStore.ts           # Active project, project list, CRUD
├── endpointStore.ts          # Endpoints for active project, selection
├── feedStore.ts              # Request feed, filtering, selection, real-time updates
├── inspectorStore.ts         # Selected request details, active tab
├── flowStore.ts              # Flows, flow runs, drafts, active flow for visualizer
├── environmentStore.ts       # Environments, variables, active environment
├── serverStore.ts            # Server start/stop, running state, port
├── settingsStore.ts          # App settings singleton (theme, ports, preferences)
├── tunnelStore.ts            # Tunnel status per project
├── recordingStore.ts         # Recording sessions, replay state
├── mcpStore.ts               # MCP server status, logs
├── licenseStore.ts           # License tier, enforcement checks
├── importExportStore.ts      # Import/export operation state
├── contractStore.ts          # Contract validation results, spec status
├── operationStore.ts         # Undo/redo operations
└── uiStore.ts                # Tiling layout, sidebar state, selections, modals
```

### Key Patterns

- **Cross-store communication**: Via Zustand's `getState()`. Example: clicking a feed row calls `feedStore.selectRequest(id)` which triggers `inspectorStore.loadRequest(id)`.
- **Optimistic updates**: User-facing actions (star, toggle endpoint) update UI immediately, roll back on IPC failure.
- **Event-driven feed**: The feed store subscribes to Tauri event listeners (`listen('request-logged', ...)`) rather than polling.
- **License enforcement**: `licenseStore.canUse(feature)` checks tier before pro-gated features.

---

## Tiling Window Manager

### Data Model

The tiling layout is a tree stored in `uiStore`:

```typescript
type TileNode =
  | { type: 'tile'; id: string; flex: number }
  | { type: 'split'; direction: 'h' | 'v'; flex: number; children: TileNode[] }

// Default layout:
const defaultLayout: TileNode = {
  type: 'split', direction: 'h', flex: 1, children: [
    { type: 'tile', id: 'feed', flex: 1.5 },
    { type: 'split', direction: 'v', flex: 1, children: [
      { type: 'tile', id: 'inspector', flex: 1.2 },
      { type: 'tile', id: 'terminal', flex: 1 },
    ]},
  ],
}
```

### Components

```
shared/tiling/
├── TilingContainer.tsx        # Renders the tree recursively
├── TileSplit.tsx               # Flex container (row or column)
├── TilePanel.tsx               # Tile chrome (header, action buttons, body slot)
├── ResizeHandle.tsx            # 5px draggable divider between siblings
├── useTileResize.ts            # mousedown/move/up logic, flex value updates
└── useTileDrag.ts              # Drag-to-rearrange with drop zones
```

Tile content is resolved via a registry:

```typescript
const tileRegistry: Record<string, React.ComponentType> = {
  feed: RequestFeed,
  inspector: Inspector,
  terminal: Terminal,
  'flow-visualizer': FlowVisualizer,
}
```

### Resize

Per the spec: mousedown captures starting flex values, mousemove computes delta and updates flex (clamped to 80px min), mouseup clears state. During drag: `user-select: none` on body, cursor override, pointer-events disabled on iframes.

### Tile Actions (All Functional)

- **Split**: Duplicates the tile into a new split, creating a second instance.
- **Minimize**: Collapses to 34px header only. Flex shrinks to 0, siblings expand. Click header to restore.
- **Maximize**: Tile takes over full content area. Others hidden. Click again or Escape to restore. Pre-maximize tree snapshot stored for restoration.
- **Detach**: Pops tile into a separate Tauri window (`WebviewWindow.create()`). Tile removed from tree. Closing the detached window re-inserts it.

### Drag-to-Rearrange

Dragging a tile header visually detaches it as a floating overlay. Other tiles show drop zone indicators (top/bottom/left/right/center). On drop, the tree is mutated: tile removed from source, inserted at target as a new split sibling (or swapped on center drop). Empty split nodes cleaned up automatically.

### Flow Visualizer Injection

`uiStore.toggleTile('flow-visualizer')` mutates the tree — inserts the tile into the right split between inspector and terminal with a new resize handle. Deactivating removes it and restores the layout.

---

## Request Feed

### Components

```
features/feed/
├── RequestFeed.tsx            # Tile body: header extras + virtualized list
├── FeedHeader.tsx             # Live dot, count badge, filter chips, search input
├── FeedRow.tsx                # Single 26px row: time, method, path, status, duration, star
├── FeedFilters.tsx            # All | Mock | Proxy | Webhook | Errors chip toggles
└── useFeedSubscription.ts     # Tauri event listener, prepends to store
```

### Data Flow

Rust HTTP server logs request → emits Tauri event `request-logged` → `feedStore` prepends to in-memory list → react-window re-renders visible rows.

### Virtualized Scrolling

`react-window` `FixedSizeList` with 26px row height. Auto-scroll when at bottom; pauses when user scrolls up with a "New requests" badge to jump to latest.

### Feed Row

CSS grid: `52px 42px 1fr 36px 44px 18px` — time, method badge, path (truncated, proxy paths teal with `-> target.com`, webhook paths purple), status (color-coded), duration, star toggle.

Row states: transparent default, `bg-hover` on hover, `bg-raised` + 2px left accent border when selected.

### Filtering

Client-side on in-memory list. Filter chips: All, Mock, Proxy, Webhook, Errors (status >= 400). Search input does substring match on path.

### Selection

Clicking a row sets `feedStore.selectedId` and triggers `inspectorStore.loadRequest(id)` to fetch full details via IPC.

---

## Inspector

### Components

```
features/inspector/
├── Inspector.tsx              # Tile body: direction diagram + tabs
├── DirectionDiagram.tsx       # Request flow path visualization
├── InspectorTabs.tsx          # Overview | Request | Response | Matched Rule
├── OverviewPanel.tsx          # Key-value grid + JSON response body
├── RequestPanel.tsx           # Request headers
├── ResponsePanel.tsx          # Response headers
├── MatchedRulePanel.tsx       # Matched endpoint + strategy details
└── JsonViewer.tsx             # Syntax-highlighted collapsible JSON
```

### Direction Diagram

Horizontal strip showing request flow as styled node pills:
- Mock: `[localhost:3000] -> [localhost:4200] Mock server`
- Proxy: `[localhost:3000] -> [localhost:4200] -> [api.stripe.com]`
- Webhook: `[localhost:3000] -> [localhost:4200] Webhook captured`

Source=green-soft, destination=accent-soft.

### Overview Panel

Key-value grid (110px label + flex value): Status, Duration, Timestamp, Strategy, Content-Type, Matched pattern. Below: `JsonViewer` with syntax highlighting (keys=accent, strings=green, numbers=yellow, booleans=purple). Collapsible nested objects.

### Empty State

Centered message: "Select a request from the feed" with subdued icon.

---

## Terminal

### Components

```
features/terminal/
├── Terminal.tsx                # Tile body: output area + input bar
├── TerminalOutput.tsx          # Scrollable command history with styled output
├── TerminalInput.tsx           # Input row with prompt, text input, hints
├── TerminalTabs.tsx            # Console | History | Logs tab toggles
├── useTerminalHistory.ts       # Command history navigation (up/down arrow)
├── useTerminalCommands.ts      # Command parser and execution
└── commands/                   # Individual command implementations
    ├── status.ts
    ├── feed.ts
    ├── inspect.ts
    ├── record.ts
    ├── replay.ts
    ├── tunnel.ts
    ├── watch.ts
    └── flow.ts
```

### Architecture

Not a pty — an application-internal command interface that calls the same stores and IPC commands the GUI uses. Each command parses arguments, calls store actions/IPC, and returns styled output lines.

### Commands

| Command | Action |
|---------|--------|
| `status` | Server state, endpoint counts |
| `feed --last N` | Show last N requests |
| `inspect <request-id>` | Show request details inline |
| `record start\|stop` | Toggle proxy recording |
| `replay <session>` | Replay a recording session |
| `tunnel start\|stop` | Control tunnel |
| `watch <pattern>` | Stream matching requests |
| `flow run <name>` | Execute flow, stream step results |
| `help` | List all commands |
| `clear` | Clear output buffer |

### Features

- **Startup banner**: "API Dev Studio v{version}" using real version from `getVersion()` Tauri API
- **Tab completion**: Matches command/subcommand names, inline suggestion in `text-3`
- **History**: Up/down arrow navigation through past commands
- **Tabs**: Console (interactive), History (past commands with timestamps, clickable), Logs (live server log stream via Tauri events, filterable by level)

### Separate CLI Binary

The `crates/cli` crate (`apidev`) is a separate compiled executable that imports `apidevstudio-core` directly without Tauri. Clap for argument parsing, runs headless. Same capabilities as the in-app terminal but for developers who prefer terminal workflows or CI integration.

---

## Sidebar & Activity Rail

### Activity Rail

48px vertical column, eight icon buttons (36x36px each):

| Button | Action |
|--------|--------|
| Request Feed | Switch sidebar to feed filters/stats |
| Endpoints | Switch sidebar to endpoint list (default) |
| Recordings | Switch sidebar to recording sessions |
| Flows | Switch sidebar to flows list + toggle flow visualizer tile |
| Environments | Switch sidebar to environment manager |
| Import/Export | Switch sidebar to import/export panel |
| Tunnel | Switch sidebar to tunnel controls |
| Settings | Switch sidebar to settings panel |

States: default (`text-2`), hover (`bg-hover` + `text-1`), active (`bg-hover` + `accent`).

### Sidebar (220px)

Search input at top. Content switches based on active rail button.

#### Endpoint List (Default)

Four collapsible VS Code-style sections:
1. **Mock (count)** — Method badge + path
2. **Proxy (count)** — Method badge + path + mode tag (`-> live` green, `rec` red pulsing, `replay` purple)
3. **Webhook Listeners (count)** — `WH` badge purple + path + capture count badge (teal)
4. **Flows (count)** — Flow icon prefix, clicking opens flow visualizer

#### Endpoint CRUD

Selecting an endpoint shows details in inspector. Editing via config panel that slides in replacing sidebar content. Right-click context menu for duplicate, delete, enable/disable.

---

## Flow Visualizer

### Components

```
features/flows/
├── FlowVisualizer.tsx          # Tile body: ReactFlow canvas + toolbar
├── FlowToolbar.tsx             # Glassmorphism overlay: zoom, play, record, validation
├── FlowValidation.tsx          # Validation indicator + issue dropdown
├── nodes/
│   ├── TriggerNode.tsx         # Green, no input, one output
│   ├── ResponseNode.tsx        # Accent, one input, one output
│   ├── BranchNode.tsx          # Yellow, one input, multiple outputs
│   └── ActionNode.tsx          # Teal, one input, two outputs (success/failure)
├── NodeChrome.tsx              # Shared: header, collapse, resize, ports
├── ConnectionLine.tsx          # Animated dashed bezier edges
├── BrokenConnection.tsx        # Red dashed + X marker for deleted nodes
├── PlayMode.tsx                # Execution overlay with node state animation
├── RecordingMode.tsx           # Tunnel URL, capture list, node creation
├── useFlowValidation.ts        # Continuous DAG validation (5 rules)
├── useFlowExecution.ts         # Play mode step-by-step with animation
└── useFlowRecording.ts         # Recording mode: tunnel, capture, auto-match
```

### ReactFlow Integration

Custom node types registered for all four node types. Custom edge type with animated dashed beziers. Dot grid background, 30%-200% zoom range.

### Node Types

- **Trigger**: Green. Entry point, no input port, one output. Method + path + condition.
- **Response**: Accent. One input, one output. Status, content-type, delay. Auto-promotes to Branch when variation added.
- **Branch**: Yellow. One input, multiple outputs (one per variation). Strategy + variation summary. Auto-demotes to Response when reduced to one variation.
- **Action**: Teal. One input, two outputs (success green-tinted, failure red-tinted). Target URL, method, expected status.

### Node Chrome (Shared)

Header (28px): type-colored overlay, status dot, method + path (truncated), collapse toggle, resize grip. Body: type-specific, auto-height. Ports: 8px circles, type-colored stroke. Collapse: header-only, ports remain visible. Horizontal resize: 140px min, 180px default, 300px max. Selected: accent stroke + drop-shadow glow.

### Delay Model

Per-node delay property: `0ms`, fixed (`150ms`), or random range (`50-200ms`). Branch nodes support per-variation delay overrides shown next to port labels.

### Play Mode

Toolbar play button or `flow run <name>` in terminal. Nodes animate through states: waiting (default) -> active (pulsing glow) -> passed (green check) -> failed (red X). Connections animate faster on active path. Completion summary in toolbar. Click any node to load execution details in inspector.

### Recording Mode

Toolbar record button starts cloudflared tunnel via `tunnelStore`. Shows pulsing red dot, public URL (copyable), elapsed time, stop button. Captures appear in live list. On stop: each capture gets Create Node / Add to Existing / Ignore actions. Re-recording reuses webhook path, auto-matches to existing nodes.

### Validation (Continuous)

Five rules enforced on every change:
1. Exactly one Trigger node
2. No severed connections (red dashed lines)
3. No orphan nodes (yellow warning border)
4. All output ports connected (yellow warning dot)
5. No circular references (DAG enforcement)

Toolbar indicator: green check when valid, yellow warning with count when invalid. Clickable dropdown lists issues with "Go to" links. Play and Save disabled when invalid.

### Draft Persistence

```sql
CREATE TABLE flow_drafts (
    flow_id TEXT PRIMARY KEY,
    nodes TEXT NOT NULL,
    edges TEXT NOT NULL,
    viewport TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (flow_id) REFERENCES flows(id) ON DELETE CASCADE
);
```

Auto-saves on every change (500ms debounce) regardless of validation state. Invalid flows survive app restarts. Visual indicator: "Draft — unsaved changes" in toolbar. Committing (on valid save) deletes the draft. Discard action reloads from saved state.

---

## Endpoint Configuration

### Components

```
features/endpoints/
├── EndpointConfig.tsx              # Main config panel
├── EndpointForm.tsx                # Shared: name, method, path, enabled
├── mock/
│   ├── MockConfig.tsx              # Response type, status, headers, body, delay
│   ├── ResponseEditor.tsx          # Handlebars editor with live preview
│   ├── VariationList.tsx           # Response variations
│   ├── VariationEditor.tsx         # Single variation config
│   ├── StrategyPicker.tsx          # Static | Sequential | Random | Conditional
│   └── CallbackEditor.tsx          # Callback config
├── proxy/
│   ├── ProxyConfig.tsx             # Target URL, auth, recording, mode, path rewrite
│   ├── AuthConfig.tsx              # Bearer | Basic | ApiKey
│   ├── MockModeConfig.tsx          # Mock selection strategy for replay
│   └── RecordingControls.tsx       # Start/stop recording, sessions
├── webhook/
│   ├── WebhookConfig.tsx           # Forward URL, auto-respond, custom response
│   └── CaptureList.tsx             # Captured webhook requests
└── shared/
    ├── HeaderEditor.tsx            # Key-value header pairs
    ├── MethodBadge.tsx             # Colored method pill
    └── PathInput.tsx               # Path input with {param} highlighting
```

Response editor supports Handlebars templates with `{{helper}}` and `{{env.VAR}}` highlighting and a live preview. Proxy auth supports Bearer, Basic, and ApiKey with environment variable substitution. All URL inputs validate client-side against SSRF blocked ranges.

---

## Remaining Features

### Environments

Environment list with active selector. Variable editor as editable table (key, value, secret toggle, enabled toggle). Global vs project-scoped with conflict indicators. Changes take effect immediately on running servers.

### Import/Export

Import always goes through a preview step. Supported: OpenAPI 3.0/3.1 (JSON/YAML, file or URL), Postman v2.0/v2.1, cURL paste, .apidev.zip archives, API registry catalog. Export: OpenAPI 3.0, project archives, Docker packages. Native save dialogs via Tauri.

### Settings

Grouped sections: General (theme, port, tray, boot), Editor (scrollbar, animations, confirmations), Updates (check, download, install toggles), MCP (port, auto-start, logging), Developer (dev mode, error reporting), About (version, links). Developer mode activated by triple-clicking version number.

### Tunnel

Shows detected provider (cloudflared/ngrok), binary status, start/stop controls, copyable public URL pill.

### MCP

Start/stop MCP server, connection info display, live log viewer with level filtering.

### Contract Validation

Link OpenAPI spec (file/URL), drift detection via spec hash, per-request conformance results in inspector's Matched Rule tab.

### Licensing

`LicenseGate` wrapper component checks `licenseStore.canUse(feature)` — renders children or upgrade prompt. Activation via key/email + machine ID to `api.apidevstudio.com`.

---

## Titlebar

38px full-width bar: brand logo ("API DEV STUDIO"), separator, project name, copyable URL pill (clipboard + "Copied!" feedback), environment tag, server status (pulsing green dot + "Listening" / red "Stopped"), stop server button, custom window controls (minimize/maximize/close since `decorations: false`). The bar itself is the window drag region.

## Status Bar

26px full-width bar. Left-to-right with 1px right border separators: running state (green/red dot + text), port, endpoint count, request count (comma-formatted), HTTPS status, tunnel status. Right-aligned: license tier.

---

## Application State Persistence

All UI state saved per-project and restored on launch:

```sql
CREATE TABLE ui_state (
    project_id TEXT PRIMARY KEY,
    tiling_layout TEXT NOT NULL,
    active_section TEXT DEFAULT 'endpoints',
    sidebar_collapsed_sections TEXT,
    selected_endpoint_id TEXT,
    selected_request_id TEXT,
    inspector_tab TEXT DEFAULT 'overview',
    feed_filters TEXT,
    terminal_history TEXT,
    terminal_active_tab TEXT DEFAULT 'console',
    flow_viewports TEXT,
    detached_tiles TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
```

Debounced saves (1 second) on meaningful changes. Restored before first render. Default layout on first launch. Detached window positions tracked and recreated on restart. Switching projects saves current state and loads target project's state.

---

## Cross-Cutting Concerns

### Error Handling

IPC errors surface via toast notifications (stacked at bottom-right, auto-dismiss 5s). JS errors reported via `report_js_error` IPC command. Frontend breadcrumb ring buffer (1,000 entries) mirrors backend collector.

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+B` | Manual bug report |
| `Ctrl+Shift+D` | Toggle developer mode |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo |
| `Ctrl+K` | Focus sidebar search |
| `Escape` | Exit maximize, close modals, deselect |
| `Ctrl+N` | New endpoint |
| `Delete` | Delete selected flow node (context-aware) |

### Undo/Redo

`operationStore` wraps backend `operations` table. Data-modifying actions push operations with serialized undo data. Undo applies reverse, redo re-applies.

### Real-Time Events

| Event | Consumer |
|-------|----------|
| `request-logged` | `feedStore` prepends to list |
| `server-status-changed` | `serverStore` updates running state |
| `flow-step-progress` | `flowStore` updates node visual states |
| `tunnel-status-changed` | `tunnelStore` updates status |
| `recording-capture` | `flowStore` appends to capture list |
| `endpoint-reloaded` | `endpointStore` refreshes list |

All listeners mounted at app root via `useEventSubscriptions`.

### Accessibility

Focusable elements with visible accent focus rings. Aria labels on rail buttons. Keyboard-navigable feed rows. Color never sole indicator. `prefers-reduced-motion` respected.

### Performance

- Feed virtualization via react-window
- Debounced persistence (UI state 1s, flow drafts 500ms)
- `React.memo` on feed rows, endpoint items, flow nodes
- Code splitting: FlowVisualizer lazy-loaded via `React.lazy()`
