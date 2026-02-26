# API Dev Studio -- Frontend Implementation Plan

> **For Claude Code:** Use this plan to implement the frontend rebuild task-by-task. Read `CLAUDE.md` for project context and `design-specification.md` for full UI/UX details. Before starting, read the kept files in `src/services/tauri/` and `src/shared/types/` to understand the backend contract.

**Goal:** Rebuild the React frontend from scratch using shadcn/ui. Wire each feature to the existing Rust/Tauri backend via the kept IPC service layer.

**Architecture:** Feature-first React app. Zustand stores call IPC commands. Backend pushes real-time updates via Tauri events. Each feature is self-contained under `src/features/`.

---

## Phase 0: Project Setup

### Task 0.1: Clean the src/ directory

Delete everything in `src/` EXCEPT `src/services/tauri/` and `src/shared/types/`.

```bash
cd /c/code/apidevstudio/application
rm -rf src/features/ src/app/ src/shared/stores/ src/shared/tiling/ src/shared/hooks/ src/shared/components/
rm -f src/main.tsx src/vite-env.d.ts src/index.css
rm -rf src/styles/
```

Verify only kept files remain:
```bash
find src/ -type f | sort
# Should show only services/tauri/*.ts and shared/types/*.ts
```

**Commit:** `chore: clean src/ for frontend rebuild, keep IPC services and types`

### Task 0.2: Install dependencies

```bash
pnpm add class-variance-authority clsx tailwind-merge lucide-react
pnpm add react-resizable-panels
pnpm add cmdk
pnpm add -D @types/node
```

Verify existing deps still present: react 19, zustand, @xyflow/react, react-window, @tauri-apps/api.

**Commit:** `chore: add shadcn/ui, react-resizable-panels, cmdk dependencies`

### Task 0.3: Initialize shadcn/ui

Run shadcn init:
```bash
pnpm dlx shadcn@latest init
```
When prompted: TypeScript, New York style, Zinc base color, CSS variables yes, `@/` import alias.

After init:
1. Update `src/index.css` to merge shadcn CSS variables with the existing theme token system. Preserve the dark/light theme tokens from the original `themes.css` (the color values are documented in `design-specification.md` Section 20).
2. Recreate `src/styles/themes.css` with the exact dark/light token values.
3. Ensure `src/lib/utils.ts` has the `cn()` utility.

Verify build works: `pnpm run vite build 2>&1 | head -20`

**Commit:** `chore: initialize shadcn/ui with existing theme tokens`

### Task 0.4: Install base shadcn components

```bash
pnpm dlx shadcn@latest add button input tooltip separator scroll-area badge dialog dropdown-menu tabs command popover toggle-group context-menu
```

Note: `command` is the cmdk wrapper used for the command palette.

**Commit:** `chore: add base shadcn/ui components`

### Task 0.5: Create entry point

Create `src/vite-env.d.ts` and `src/main.tsx` (minimal placeholder that mounts a div with "API Dev Studio" centered).

Verify dev server starts: `pnpm run vite`

**Commit:** `chore: create entry point with placeholder`

---

## Phase 1: App Shell

Build the workbench layout: titlebar, activity rail, sidebar, main panel area, status bar.

### Task 1.1: UI store

Create `src/shared/stores/uiStore.ts`:

```typescript
interface UiState {
  activeSection: SidebarSection  // 'feed' | 'endpoints' | 'recordings' | 'flows' | 'environments' | 'import-export' | 'tunnel' | 'settings'
  sidebarCollapsed: boolean
  endpointGrouping: 'type' | 'resource' | 'folder'  // endpoint sidebar grouping mode
  mainView: 'feed' | 'endpoint-config' | 'environment-editor' | 'flow-editor' | 'docs'
  setActiveSection: (section: SidebarSection) => void
  toggleSidebar: () => void
  setEndpointGrouping: (mode: 'type' | 'resource' | 'folder') => void
  setMainView: (view: UiState['mainView']) => void
}
```

Create `src/shared/stores/index.ts` barrel export.

Write test for section switching and grouping toggle.

**Commit:** `feat: add uiStore with sidebar section, grouping mode, and main view state`

### Task 1.2: Settings store

Create `src/shared/stores/settingsStore.ts`:

```typescript
interface SettingsState {
  settings: AppSettings | null
  loading: boolean
  load: () => Promise<void>
  update: (patch: Partial<AppSettings>) => Promise<void>
  setTheme: (theme: Theme) => Promise<void>
}
```

Calls `settingsCommands.get()` and `settingsCommands.update()`. Applies theme by setting `data-theme` attribute on `<html>`. Handles `system` theme via `prefers-color-scheme` media query.

**Commit:** `feat: add settingsStore with theme application`

### Task 1.3: Titlebar

Create `src/app/Titlebar.tsx`.

Custom window chrome with drag region. Left: brand text, project name placeholder, URL pill placeholder, server status placeholder. Right: minimize, maximize, close buttons (custom SVG icons).

Uses `getCurrentWindow()` from `@tauri-apps/api/window` for window controls.

See `design-specification.md` Section 2 for full layout.

**Commit:** `feat: add custom titlebar with window controls`

### Task 1.4: Activity Rail

Create `src/app/ActivityRail.tsx`.

Vertical column of icon buttons using lucide-react icons. Top section: feed, endpoints, recordings, flows, environments, import-export. Bottom section (after spacer): tunnel, settings.

Each button has a Tooltip (shadcn) on the right side. Active state: `bg-accent/15 text-accent`.

Wire to `uiStore.setActiveSection()`.

**Commit:** `feat: add activity rail with section navigation`

### Task 1.5: Sidebar shell

Create `src/app/Sidebar.tsx`.

Empty sidebar that shows active section title. Content slots will be filled per-feature in later phases. Hidden when `sidebarCollapsed` is true.

220px width, `bg-bg-base`, border-right.

**Commit:** `feat: add sidebar shell component`

### Task 1.6: Main panel area

Create `src/app/MainPanels.tsx`.

Uses `react-resizable-panels`:
- Root: `PanelGroup direction="horizontal"`
  - Primary panel (55% default, 30% min): placeholder "Request Feed"
  - Resize handle (1px, accent on hover)
  - Secondary panel (45% default, 25% min):
    - `PanelGroup direction="vertical"`
      - Inspector (60% default, 20% min): placeholder
      - Resize handle
      - Terminal (40% default, 15% min): placeholder

**Commit:** `feat: add main panel layout with react-resizable-panels`

### Task 1.7: Status bar

Create `src/app/StatusBar.tsx`.

26px height. Left: server status dot + text, port, endpoint count, request count. Right: license tier badge.

All placeholder values for now. Will be wired to stores in later phases.

**Commit:** `feat: add status bar component`

### Task 1.8: Assemble app shell

Create `src/app/AppShell.tsx` (composes Titlebar + ActivityRail + Sidebar + MainPanels + StatusBar).

Create `src/app/useAppInit.ts` (loads settings on mount, returns `ready` boolean).

Create `src/app/App.tsx` (shows loading state until ready, then renders AppShell).

Update `src/main.tsx` to mount App.

Install Sonner for toast notifications:
```bash
pnpm dlx shadcn@latest add sonner
```

Add `<Toaster />` from Sonner to App.

Verify with `pnpm run vite` -- should see the full shell layout with placeholders.

**Commit:** `feat: assemble app shell with all layout zones`

---

## Phase 2: Projects

### Task 2.1: Project store

Create `src/shared/stores/projectStore.ts`:

```typescript
interface ProjectState {
  projects: Project[]
  activeProject: Project | null
  loading: boolean
  load: () => Promise<void>
  create: (name: string, port: number) => Promise<Project>
  update: (project: Project) => Promise<void>
  delete: (id: string) => Promise<void>
  setActive: (id: string) => Promise<void>
  duplicate: (id: string) => Promise<Project>
}
```

Write tests (mock IPC commands). Verify state updates correctly.

**Commit:** `feat: add projectStore with CRUD and active project selection`

### Task 2.2: Project selector in titlebar

Create `src/features/projects/ProjectSelector.tsx`.

Dropdown (shadcn DropdownMenu) in the titlebar showing:
- Active project name + port
- List of all projects
- "New Project" option
- "Project Settings" option

Wire to `projectStore`.

Modify `src/app/Titlebar.tsx` to include ProjectSelector.

**Commit:** `feat: add project selector dropdown to titlebar`

### Task 2.3: Project dialog

Create `src/features/projects/ProjectDialog.tsx`.

shadcn Dialog with form: name (required), port (number, validated 1024-65535), description (optional). Reused for create and edit.

**Commit:** `feat: add project create/edit dialog`

### Task 2.4: Wire project initialization

Modify `src/app/useAppInit.ts`:
- Load projects after settings
- Auto-select first project if none active
- Load active project's data (endpoints, environments)

**Commit:** `feat: load projects on app initialization`

---

## Phase 3: Endpoints

### Task 3.1: Endpoint store

Create `src/shared/stores/endpointStore.ts`:

```typescript
interface EndpointState {
  endpoints: Endpoint[]
  selectedId: string | null
  loading: boolean
  load: (projectId: string) => Promise<void>
  create: (endpoint: CreateEndpoint) => Promise<Endpoint>
  update: (endpoint: Endpoint) => Promise<void>
  delete: (id: string) => Promise<void>
  select: (id: string | null) => void
  getGroupedByType: () => { mock: Endpoint[]; proxy: Endpoint[]; webhook: Endpoint[] }
  getGroupedByResource: () => Record<string, Endpoint[]>
  getGroupedByFolder: () => Record<string, Endpoint[]>
}
```

`getGroupedByResource()` extracts the resource name from the path:
- `/api/users/{id}` -> "Users"
- `/api/v2/orders/{orderId}/items` -> "Orders"
- `/health` -> "Ungrouped"
- Heuristic: skip common prefixes (`api`, `v1`, `v2`, `v3`), take next segment, capitalize

Subscribe to `projectStore` -- reload endpoints when active project changes.

Write tests for grouping logic.

**Commit:** `feat: add endpointStore with CRUD, selection, and grouping`

### Task 3.2: Endpoint sidebar

Create `src/features/sidebar/EndpointList.tsx`.

Header: grouping toggle (Type | Resource | Folder) as shadcn ToggleGroup. Search/filter input below.

**Type view:** Four collapsible sections (Mock, Proxy, Webhook, Flows) with count badges. Each item shows method badge + path.

**Resource view:** Collapsible sections per detected resource. Items show method badge + full path.

**Folder view:** Collapsible sections per `folder_path`. "Ungrouped" for endpoints without a folder. Drag-to-move between folders.

**Search/filter:** Recognizes method keywords (GET, POST, etc.) and filters by method. Everything else filters by path/group name. Combine: "GET users" filters to GET endpoints containing "users".

Footer: "+ New Endpoint" button.

Context menu on right-click: Edit, Duplicate, Delete, Move to Folder, Enable/Disable.

Modify `src/app/Sidebar.tsx` to render EndpointList when `activeSection === 'endpoints'`.

See `design-specification.md` Section 4.1 for full details.

**Commit:** `feat: add endpoint sidebar with three grouping modes and search`

### Task 3.3: Create endpoint dialog

Create `src/features/endpoints/CreateEndpointDialog.tsx`.

Dialog with: endpoint type selector (Mock | Proxy | Webhook), name, method dropdown, path input. Type-specific fields appear based on selection. Wire to `endpointStore.create()`.

**Commit:** `feat: add create endpoint dialog`

### Task 3.4: Shared endpoint config components

Create shared components used across all endpoint types:

- `src/features/endpoints/shared/HeaderEditor.tsx` -- Key-value pair editor for HTTP headers. Add/remove rows. Environment variable highlighting in values.
- `src/features/endpoints/shared/MethodBadge.tsx` -- Colored method pill (GET=green, POST=accent, PUT=yellow, DELETE=red).
- `src/features/endpoints/shared/PathInput.tsx` -- Path input with `{param}` syntax highlighting and environment variable pills.
- `src/features/endpoints/shared/EnvVariablePill.tsx` -- Renders `{{env.VAR}}` as colored inline pills. Hover shows resolved value. Unresolved = red pill. Typing `{{` triggers autocomplete of known variable keys.

**Commit:** `feat: add shared endpoint config components with env variable pills`

### Task 3.5: Mock endpoint config

Create `src/features/endpoints/mock/MockConfigPanel.tsx`.

Sections from top to bottom:
1. Response type selector (Static | Sequential | Random | Conditional) as segmented control
2. Base response: status code, headers (HeaderEditor), body (textarea/code area, monospace), delay
3. Template helper reference (collapsible)
4. Response variations (vertical card stack -- see below)
5. Callbacks section

**Response variation cards:**
Create `src/features/endpoints/mock/VariationCard.tsx` and `src/features/endpoints/mock/VariationStack.tsx`.

Strategy selector above the stack. Each card:
- Collapsed: drag handle | status badge | body preview (40 chars) | expand chevron
- Expanded: full editor (status, headers, body, delay) + mode-specific fields (weight for random, condition for conditional)
- Drag-to-reorder (use a lightweight drag library or HTML5 drag API)

"+ Add Variation" button at bottom of stack.

See `design-specification.md` Section 10.1 for full details.

**Commit:** `feat: add mock endpoint configuration with variation cards`

### Task 3.6: Proxy endpoint config

Create `src/features/endpoints/proxy/ProxyConfigPanel.tsx`.

Target URL input with env variable pills. Mode toggle (Live | Mock). Auth config (None | Bearer | Basic | ApiKey). Path rewrite, redirects, timeout. Recording controls (start/stop with red pulsing dot).

See `design-specification.md` Section 10.2.

**Commit:** `feat: add proxy endpoint configuration panel`

### Task 3.7: Webhook endpoint config

Create `src/features/endpoints/webhook/WebhookConfigPanel.tsx`.

Forward URL (optional, with env pills), forward headers toggle, auto-respond toggle, custom response body, timeout. Recent captures list.

See `design-specification.md` Section 10.3.

**Commit:** `feat: add webhook endpoint configuration panel`

### Task 3.8: Endpoint config panel (router)

Create `src/features/endpoints/EndpointConfigPanel.tsx`.

Renders the shared header (name, method, path, enabled toggle) and delegates to MockConfigPanel, ProxyConfigPanel, or WebhookConfigPanel based on `endpoint.endpoint_type`.

"Back to Feed" button at top left returns `uiStore.mainView` to `'feed'`.

Modify `src/app/MainPanels.tsx`: when `uiStore.mainView === 'endpoint-config'`, render EndpointConfigPanel in the primary panel instead of the feed.

**Commit:** `feat: wire endpoint config into main panel with type-based routing`

---

## Phase 4: Server Controls

### Task 4.1: Server store

Create `src/shared/stores/serverStore.ts`:

```typescript
interface ServerState {
  isRunning: boolean
  port: number | null
  url: string | null
  https: boolean
  starting: boolean
  start: (projectId: string) => Promise<void>
  stop: (projectId: string) => Promise<void>
  checkStatus: (projectId: string) => Promise<void>
  setStatus: (status: { isRunning: boolean; port?: number; https?: boolean }) => void
}
```

**Commit:** `feat: add serverStore with start/stop lifecycle`

### Task 4.2: Event subscriptions

Create `src/app/useEventSubscriptions.ts`.

Mounts Tauri event listeners at app root. Dispatches to stores:

```typescript
listen('server-status-changed', (event) => serverStore.setStatus(event.payload))
listen('request-logged', (event) => feedStore.addRequest(event.payload))
listen('tunnel-status-changed', (event) => tunnelStore.setStatus(event.payload))
listen('flow-step-progress', (event) => flowStore.updateStepProgress(event.payload))
listen('recording-capture', (event) => recordingStore.addCapture(event.payload))
listen('endpoint-reloaded', (event) => endpointStore.reloadEndpoint(event.payload))
```

Cleanup all listeners on unmount. Wire into `App.tsx`.

**Note:** Some events may not be emitted by the backend yet. If a listener doesn't fire during testing, the backend event emission needs to be added. Check `src-tauri/src/commands/server.rs` for `server-status-changed` and the core HTTP handler for `request-logged`. If missing, add `app_handle.emit("event-name", payload)` calls in the relevant Rust command handlers.

**Commit:** `feat: add Tauri event subscription system`

### Task 4.3: Titlebar server controls

Modify `src/app/Titlebar.tsx`:
- Show copyable URL pill (`localhost:{port}`) when server is running
- Start/Stop button with loading spinner
- Server status dot (green pulsing when running, gray when stopped)
- Wire to `serverStore`

Modify `src/app/StatusBar.tsx`:
- Wire server status, port, endpoint count, request count to live store data

**Commit:** `feat: add server controls to titlebar and live status bar`

---

## Phase 5: Request Feed

### Task 5.1: Feed store

Create `src/shared/stores/feedStore.ts`:

```typescript
interface FeedState {
  requests: RequestSummary[]
  selectedId: string | null
  filters: { types: string[]; statusCodes: string[]; search: string }
  loading: boolean
  load: (projectId: string) => Promise<void>
  addRequest: (request: RequestSummary) => void  // prepend, called from event listener
  select: (id: string | null) => void
  setFilters: (filters: Partial<FeedState['filters']>) => void
  star: (id: string) => Promise<void>
  deleteAll: (projectId: string) => Promise<void>
  getFiltered: () => RequestSummary[]  // apply current filters
}
```

`addRequest` prepends to the list (newest first). `getFiltered` applies type/status/search filters client-side.

Write tests for filtering logic.

**Commit:** `feat: add feedStore with filtering and real-time updates`

### Task 5.2: Request feed component

Create:
- `src/features/feed/RequestFeed.tsx` -- Panel body: header + virtualized list
- `src/features/feed/FeedToolbar.tsx` -- Live dot, count badge, filter chips (All | Mock | Proxy | Webhook | Errors), search input, clear button
- `src/features/feed/FeedRow.tsx` -- Single row (React.memo). Grid: time | method badge | path | status code | duration | star toggle on hover. 36px height.

Uses `react-window` FixedSizeList for virtualization.

**Behavior:**
- Auto-scroll when at bottom; "New requests" badge when scrolled up
- Click row to select (updates feedStore, loads in inspector)
- Star toggle on hover

Wire into `MainPanels.tsx` as primary panel content when `mainView === 'feed'`.

See `design-specification.md` Section 7.

**Commit:** `feat: add request feed with virtual scrolling and filters`

---

## Phase 6: Inspector

### Task 6.1: Inspector store

Create `src/shared/stores/inspectorStore.ts`:

```typescript
interface InspectorState {
  selectedRequest: ApiRequest | null
  activeTab: 'overview' | 'request' | 'response' | 'rule'
  loading: boolean
  selectRequest: (id: string) => Promise<void>  // fetches full request via IPC
  setActiveTab: (tab: InspectorState['activeTab']) => void
  clear: () => void
}
```

Subscribe to `feedStore.selectedId` -- auto-load when selection changes.

**Commit:** `feat: add inspectorStore for request detail viewing`

### Task 6.2: Inspector panel

Create:
- `src/features/inspector/InspectorPanel.tsx` -- Direction diagram + tabs
- `src/features/inspector/DirectionDiagram.tsx` -- Horizontal strip showing request flow path
- `src/features/inspector/tabs/OverviewTab.tsx` -- Key-value grid + JSON response body
- `src/features/inspector/tabs/RequestTab.tsx` -- Request headers + query params + body
- `src/features/inspector/tabs/ResponseTab.tsx` -- Status + response headers + body
- `src/features/inspector/tabs/MatchedRuleTab.tsx` -- Endpoint match details
- `src/features/inspector/JsonViewer.tsx` -- Syntax-highlighted collapsible JSON

Uses shadcn Tabs. Empty state: "Select a request from the feed".

Wire into MainPanels as secondary panel (top).

See `design-specification.md` Sections 8 for details.

**Commit:** `feat: add inspector panel with request/response detail tabs`

---

## Phase 7: Terminal

### Task 7.1: Terminal panel

Create:
- `src/shared/stores/terminalStore.ts` -- Command history, log entries, active tab
- `src/features/terminal/TerminalPanel.tsx` -- Three tabs (Console | History | Logs) + input bar
- `src/features/terminal/TerminalOutput.tsx` -- Scrollable output area
- `src/features/terminal/TerminalInput.tsx` -- Input with prompt, up/down history, tab completion
- `src/features/terminal/useTerminalCommands.ts` -- Command parser dispatching to stores/IPC

Not a pty. Application-internal command interface. Commands: `status`, `feed --last N`, `inspect <id>`, `record start|stop`, `replay <session>`, `tunnel start|stop`, `watch <pattern>`, `flow run <name>`, `help`, `clear`.

Wire into MainPanels as secondary panel (bottom).

See `design-specification.md` Section 9.

**Commit:** `feat: add terminal panel with command console`

---

## Phase 8: Environments

### Task 8.1: Environment store

Create `src/shared/stores/environmentStore.ts`:

```typescript
interface EnvironmentState {
  environments: Environment[]
  activeEnvironmentId: string | null
  loading: boolean
  load: (projectId: string) => Promise<void>
  create: (env: Partial<Environment>) => Promise<Environment>
  update: (env: Environment) => Promise<void>
  delete: (id: string) => Promise<void>
  setActive: (id: string) => Promise<void>
  duplicate: (id: string) => Promise<Environment>
  getResolvedVariables: () => Record<string, string>  // merged global + project, active env
}
```

**Commit:** `feat: add environmentStore with CRUD and active selection`

### Task 8.2: Environment sidebar

Create `src/features/sidebar/EnvironmentList.tsx`.

Lists environments (global at top, project-scoped below). Active indicator with radio button. Click to select as active and open editor in main panel. "+ New Environment" button.

Modify `src/app/Sidebar.tsx` to render when `activeSection === 'environments'`.

**Commit:** `feat: add environment sidebar`

### Task 8.3: Environment editor

Create `src/features/environments/EnvironmentEditor.tsx`.

Inline-editable table: Key (30%) | Value (50%, masked if secret) | Secret toggle (10%) | Enabled toggle (10%). Add/remove row buttons. Auto-save with 500ms debounce.

Wire into MainPanels: when `mainView === 'environment-editor'`, render in primary panel.

**Commit:** `feat: add environment variable editor`

### Task 8.4: Environment switcher in titlebar

Modify `src/app/Titlebar.tsx`:
- Show active environment name as a badge
- Click opens a popover with environment list for quick switching
- Wire to `environmentStore.setActive()`

**Commit:** `feat: add environment switcher to titlebar`

---

## Phase 9: Import/Export

### Task 9.1: Import/export store

Create `src/shared/stores/importExportStore.ts` -- operation state, format selection, preview data.

**Commit:** `feat: add importExportStore`

### Task 9.2: Import dialog

Create `src/features/import-export/ImportDialog.tsx`.

Multi-step dialog:
1. Format selection: OpenAPI | Postman | cURL | Archive | API Registry
2. Source: file picker (Tauri native dialog) or URL input or paste area
3. Preview: endpoint list with checkboxes, warnings
4. Confirm: import with progress indicator

Wire to `importCommands.*`.

**Commit:** `feat: add multi-format import dialog with preview`

### Task 9.3: Export dialog

Create `src/features/import-export/ExportDialog.tsx`.

Format selection (OpenAPI JSON/YAML | Archive | Docker), preview, save via native dialog.

Wire to `exportCommands.*`.

**Commit:** `feat: add export dialog`

### Task 9.4: Import/export sidebar

Create `src/features/sidebar/ImportExportPanel.tsx`.

Import and export buttons with recent history list. Modify Sidebar to render when `activeSection === 'import-export'`.

**Commit:** `feat: add import/export sidebar panel`

---

## Phase 10: Flows

### Task 10.1: Flow store

Create `src/shared/stores/flowStore.ts`:

```typescript
interface FlowState {
  flows: Flow[]
  activeFlowId: string | null
  drafts: Record<string, { nodes: any[]; edges: any[]; viewport: any }>  // auto-saved
  loading: boolean
  load: (projectId: string) => Promise<void>
  create: (flow: Partial<Flow>) => Promise<Flow>
  update: (flow: Flow) => Promise<void>
  delete: (id: string) => Promise<void>
  setActive: (id: string | null) => void
  saveDraft: (flowId: string, data: { nodes: any[]; edges: any[]; viewport: any }) => void
  updateStepProgress: (payload: { flow_id: string; node_id: string; status: string }) => void
}
```

Drafts auto-save to localStorage (500ms debounce). Invalid flows survive restarts.

**Commit:** `feat: add flowStore with CRUD and draft management`

### Task 10.2: Flow sidebar

Create `src/features/sidebar/FlowList.tsx`.

List of flows with enabled/disabled toggle. Click to open flow editor. "+ New Flow" button. Modify Sidebar for `activeSection === 'flows'`.

**Commit:** `feat: add flow sidebar navigation`

### Task 10.3: Flow editor

Create:
- `src/features/flows/FlowEditor.tsx` -- Wraps `@xyflow/react` ReactFlow
- `src/features/flows/FlowToolbar.tsx` -- Add Node dropdown, zoom, validation indicator, play/record/save buttons
- `src/features/flows/nodes/TriggerNode.tsx` -- Green, no input, 1 output
- `src/features/flows/nodes/ResponseNode.tsx` -- Accent, 1 input, 1 output
- `src/features/flows/nodes/BranchNode.tsx` -- Yellow, 1 input, N outputs
- `src/features/flows/nodes/ActionNode.tsx` -- Teal, 1 input, 2 outputs (success/failure)
- `src/features/flows/ConnectionLine.tsx` -- Animated dashed bezier edges
- `src/features/flows/useFlowValidation.ts` -- Continuous DAG validation (5 rules)
- `src/features/flows/converters.ts` -- `backendToXyflow()` and `xyflowToBackend()`

Wire into MainPanels: when `mainView === 'flow-editor'`, render in primary panel.

See `design-specification.md` Section 12 for node types, validation rules, play mode, and recording mode.

**Commit:** `feat: add flow DAG editor with custom nodes and validation`

### Task 10.4: Flow execution visualization

Create `src/features/flows/PlayMode.tsx` -- execution overlay with node state animations (waiting, active/pulsing, passed/green check, failed/red X).

This depends on the backend `flow-step-progress` event being emitted. If the backend flow execution engine is not yet implemented, build the UI with mock event data and note what backend work is needed.

**Commit:** `feat: add flow play mode with execution visualization`

---

## Phase 11: Command Palette

### Task 11.1: Command palette

Create `src/features/command-palette/CommandPalette.tsx`.

Uses the shadcn Command component (wraps cmdk). Renders as a centered overlay dialog.

**Command registry:**
- Navigation: Go to each sidebar section
- Endpoints: New Mock/Proxy/Webhook, search endpoints
- Projects: Switch project, new project, project settings
- Server: Start, stop, restart
- Environment: Switch environment, new environment
- Import: OpenAPI, Postman, cURL
- Export: OpenAPI, archive, Docker
- Tools: Toggle tunnel, toggle MCP, generate TLS
- View: Toggle sidebar, toggle theme

Each command has: label, category, shortcut hint (if applicable), action function.

Fuzzy search across all command labels. Group headers in results. Recently used commands appear first (track in localStorage).

Create `src/app/useKeyboard.ts` -- global keyboard handler:
- Ctrl/Cmd+K -> open command palette
- Ctrl/Cmd+N -> new endpoint
- Ctrl/Cmd+Enter -> start/stop server
- Ctrl/Cmd+Z -> undo
- Ctrl/Cmd+Shift+Z -> redo
- Ctrl/Cmd+, -> open settings
- Ctrl/Cmd+1-8 -> switch sidebar section
- Escape -> close palette / close modal / deselect

Wire CommandPalette into App.tsx. Wire useKeyboard into App.tsx.

**Commit:** `feat: add command palette with fuzzy search and keyboard shortcuts`

---

## Phase 12: Settings, Licensing, MCP, Tunnel

### Task 12.1: Settings panel

Create `src/features/settings/SettingsPanel.tsx`.

Rendered in sidebar when `activeSection === 'settings'`. Grouped sections with controls. Wire to `settingsStore`.

**Commit:** `feat: add settings panel`

### Task 12.2: License management

Create `src/shared/stores/licenseStore.ts`:

```typescript
interface LicenseState {
  tier: 'free' | 'pro'
  machineId: string | null
  loading: boolean
  load: () => Promise<void>
  activateKey: (key: string) => Promise<void>
  activateEmail: (email: string) => Promise<void>
  canUse: (feature: ProFeature) => boolean
}

type ProFeature = 'unlimited-projects' | 'unlimited-endpoints' | 'unlimited-requests' | 'flows' | 'environments' | 'contracts' | 'tunnels' | 'multiple-windows'
```

Create `src/features/licensing/LicenseGate.tsx` -- wrapper component that checks `canUse()` and shows upgrade prompt if free tier.

Create `src/features/licensing/LicensePanel.tsx` -- current status, activation form, feature limits display.

**Commit:** `feat: add license management and feature gates`

### Task 12.3: MCP panel

Create `src/shared/stores/mcpStore.ts` and `src/features/mcp/McpPanel.tsx`.

Start/stop MCP server. Connection info display. Live log viewer with level filtering. Rendered in sidebar or as a section in settings.

**Commit:** `feat: add MCP server control panel`

### Task 12.4: Tunnel panel

Create `src/shared/stores/tunnelStore.ts` and `src/features/tunnel/TunnelPanel.tsx`.

Provider detection, download button, start/stop, public URL pill. Modify Sidebar for `activeSection === 'tunnel'`.

**Commit:** `feat: add tunnel management panel`

### Task 12.5: Recordings sidebar

Create `src/shared/stores/recordingStore.ts` and `src/features/sidebar/RecordingsList.tsx`.

Recording session list, replay controls, "Generate Mocks" action. Modify Sidebar for `activeSection === 'recordings'`.

**Commit:** `feat: add recordings sidebar and replay controls`

### Task 12.6: Contract validation

Create `src/shared/stores/contractStore.ts` and `src/features/contracts/ContractPanel.tsx`.

Spec import, drift detection, per-endpoint validation display. Integrated into inspector's Matched Rule tab.

**Commit:** `feat: add contract validation panel`

---

## Phase 13: In-App Documentation

### Task 13.1: Docs viewer

Create `src/features/docs/DocsViewer.tsx`.

Renders markdown files from the bundled `documentation/` directory:
- Sidebar: table of contents from headings
- Content: rendered markdown with syntax-highlighted code blocks
- Search: full-text search across docs
- Navigation: breadcrumbs

Access points:
- Command palette: "Open Documentation"
- Help button in status bar or titlebar
- "Learn more" links throughout the UI

Wire into MainPanels: when `mainView === 'docs'`, render in primary panel.

**Note:** The markdown files need to be accessible from the frontend. Either bundle them as static assets in the Vite build, or load them via a Tauri IPC command that reads from the filesystem. Check if a docs-reading command already exists; if not, a simple Rust command that reads files from the bundled docs directory will be needed.

**Commit:** `feat: add in-app documentation viewer`

---

## Phase 14: Crash Reports & Error Handling

### Task 14.1: Error boundary and crash reports

Create `src/app/useErrorReporting.ts`:
- Global `window.onerror` and `window.onunhandledrejection` handlers
- Catches JS errors and sends to `errorCommands.reportJsError()` to save locally
- Shows toast: "Something went wrong. A crash report has been saved."
- Frontend breadcrumb ring buffer (1,000 entries)

Create `src/features/settings/ErrorReportsPanel.tsx`:
- Lists saved crash reports (from `errorCommands.list()`)
- Click to view: shows the redacted version with expandable sections
- "Upload Report" button: sends redacted JSON to `api.apidevstudio.com/reports`, shows confirmation with report ID
- "Export as File" button: saves redacted JSON to user-chosen location via Tauri save dialog
- "Delete" and "Delete All" buttons

No telemetry. Nothing is ever sent automatically.

Wire error reporting into App.tsx.

**Commit:** `feat: add local crash reports with optional upload`

---

## Phase 15: State Persistence & Polish

### Task 15.1: UI state persistence

Create `src/shared/hooks/useStatePersistence.ts`.

Debounced saves (1 second) of UI state per project:
- Panel sizes
- Active sidebar section
- Endpoint grouping mode
- Collapsed sidebar sections
- Selected endpoint/request IDs
- Inspector active tab
- Feed filter state
- Terminal history
- Flow editor viewports

Persistence target: IPC call to save to `ui_state` table in project.db. If the backend command doesn't exist yet, fall back to localStorage keyed by project ID.

Restore before first render when switching projects.

**Commit:** `feat: add UI state persistence`

### Task 15.2: Undo/Redo

Create `src/shared/stores/operationStore.ts`.

Wraps data-modifying actions. Ctrl+Z applies reverse, Ctrl+Shift+Z re-applies. Uses the `operations` table in the backend.

**Commit:** `feat: add undo/redo for data operations`

### Task 15.3: Accessibility pass

Review all components against `design-specification.md` Section 23:
- Focus rings on all interactive elements
- Focus trap in modals and command palette
- `aria-label` on icon-only buttons
- Keyboard-navigable feed rows (arrow keys)
- `prefers-reduced-motion` respected (replace animations with instant changes)
- `aria-live="polite"` on toasts and feed updates

**Commit:** `feat: accessibility improvements across all components`

### Task 15.4: Animation pass

Add animations per `design-specification.md` Section 22:
- Server status pulse (2s)
- Feed live dot (1.5s)
- Terminal cursor blink (1s)
- Hover/active transitions (120-150ms ease)
- Panel collapse (200ms ease-out)

All gated behind `prefers-reduced-motion` check.

**Commit:** `feat: add animations with reduced-motion support`

### Task 15.5: Empty states

Add empty state components for:
- No projects: "Create your first project to get started" + Create button
- No endpoints: "No endpoints yet. Create one or import from OpenAPI." + Create and Import buttons
- Empty feed: "Start your server to see requests here" + Start Server button
- No environments: "Add an environment to manage variables" + Create button
- No flows: "Create a flow to orchestrate API requests" + Create button
- Inspector with nothing selected: "Select a request from the feed"

**Commit:** `feat: add empty states for all sections`

---

## Phase 16: Integration & Verification

### Task 16.1: End-to-end wiring verification

With the Tauri backend running (`pnpm tauri dev`), verify the full flow:

1. Create a project -> appears in project selector
2. Create a mock endpoint -> appears in sidebar (all three grouping modes)
3. Start server -> green dot, URL pill shows port
4. Make a request to the mock endpoint (curl or browser) -> appears in feed
5. Click feed row -> inspector shows details
6. Create environment variables -> pills render in URL inputs
7. Switch environments -> resolved values change
8. Import OpenAPI spec -> endpoints created with correct grouping
9. Open command palette -> fuzzy search works, commands execute
10. Trigger error -> crash report saved, viewable, uploadable
11. Terminal commands work (status, feed, help)

Document any backend events that need to be added and any IPC commands that behave differently than expected.

### Task 16.2: Performance verification

- Feed with 500+ items: virtual scroll handles without jank
- Endpoint list with 100+ items: grouping and filtering responsive
- Flow editor with 20+ nodes: smooth pan/zoom
- Panel resize: no layout thrash

### Task 16.3: Theme verification

Toggle dark/light/system. Verify:
- All text readable
- All borders visible
- Method badge colors correct
- Status indicators distinguishable
- No unstyled components

---

## Backend Events Checklist

Events the frontend depends on. If any are not emitted by the backend, they need to be added to the relevant Rust command handler by calling `app_handle.emit("event-name", payload)`:

| Event | Where to emit | Payload |
|-|-|-|
| `server-status-changed` | `src-tauri/src/commands/server.rs` after start/stop | `{ running: bool, port: Option<u16> }` |
| `request-logged` | Core HTTP handler after logging to DB | `{ id, method, path, status, duration, timestamp, endpoint_type }` |
| `recording-capture` | Core HTTP handler when recording mode active | `{ endpoint_id, session_id }` |
| `tunnel-status-changed` | `src-tauri/src/commands/tunnel.rs` after start/stop | `{ connected: bool, url: Option<String> }` |
| `flow-step-progress` | Flow execution engine (if implemented) | `{ flow_id, node_id, status }` |
| `endpoint-reloaded` | `src-tauri/src/commands/endpoints.rs` after update | `{ endpoint_id }` |

---

## Store Dependency Graph

```
settingsStore       (standalone, loaded first)
projectStore        (standalone, loaded second)
  |
  +-> endpointStore   (reloads when active project changes)
  +-> feedStore        (reloads when active project changes)
  +-> environmentStore (reloads when active project changes)
  +-> flowStore        (reloads when active project changes)
  +-> serverStore      (checks status when active project changes)
  +-> recordingStore   (reloads when active project changes)
  +-> contractStore    (reloads when active project changes)
  +-> tunnelStore      (checks status when active project changes)

feedStore -> inspectorStore  (selection triggers detail load)
licenseStore                 (standalone, loaded on init, gates features)
uiStore                      (standalone, UI-only state)
terminalStore                (standalone, local state)
mcpStore                     (standalone)
operationStore               (standalone, wraps mutations)
importExportStore            (standalone, operation state)
```

---

## File Count Estimate

| Category | Files |
|-|-|
| App shell (Phase 1) | ~10 |
| Stores (all phases) | ~17 |
| Projects (Phase 2) | ~3 |
| Endpoints (Phase 3) | ~15 |
| Server (Phase 4) | ~3 |
| Feed (Phase 5) | ~4 |
| Inspector (Phase 6) | ~8 |
| Terminal (Phase 7) | ~5 |
| Environments (Phase 8) | ~4 |
| Import/Export (Phase 9) | ~4 |
| Flows (Phase 10) | ~12 |
| Command palette (Phase 11) | ~3 |
| Settings/License/MCP/Tunnel (Phase 12) | ~10 |
| Docs viewer (Phase 13) | ~2 |
| Error handling (Phase 14) | ~3 |
| Persistence/Polish (Phase 15) | ~5 |
| **Total** | **~108 files** |
