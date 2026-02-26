# API Dev Studio -- Frontend Design Specification

This document is the complete UI/UX specification for the API Dev Studio frontend rebuild. It describes every component, interaction, and visual detail. Build exactly what is described here.

---

## 1. App Shell Layout

The app uses a workbench layout with five zones:

```
+----------------------------------------------+
|                  Titlebar (38px)              |
+----+----------+------------------------------+
|    |          |                              |
| AR | Sidebar  |     Main Panel Area          |
|48px|  220px   |  (react-resizable-panels)    |
|    |          |                              |
+----+----------+------------------------------+
|              Status Bar (26px)               |
+----------------------------------------------+
```

Implementation: CSS flexbox (not grid). Full viewport height. No native window decorations (`decorations: false` in tauri.conf.json).

```tsx
<div className="h-screen flex flex-col bg-bg-base">
  <Titlebar />                    {/* h-[38px] */}
  <div className="flex flex-1 min-h-0">
    <ActivityRail />              {/* w-12 */}
    <Sidebar />                   {/* w-[220px], collapsible */}
    <MainPanels />                {/* flex-1 */}
  </div>
  <StatusBar />                   {/* h-[26px] */}
</div>
```

---

## 2. Titlebar (38px)

Custom window chrome. The entire bar is a drag region (`data-tauri-drag-region`).

**Left section:**
- Brand text: "API DEV STUDIO" (11px, semibold, text-text-1, tracking-wider)
- Separator (1px vertical, border-border)
- Active project name (12px, text-text-0). Click opens project selector dropdown.
- Copyable URL pill: Shows `localhost:{port}` when server is running. Click copies to clipboard with "Copied!" feedback (1.5s). Bordered pill with monospace font.
- Environment tag: Active environment name in a small badge (bg-accent-soft, text-accent). Click opens environment switcher.
- Server status indicator:
  - Running: Pulsing green dot (2s infinite animation) + "Listening" text
  - Stopped: Gray dot + "Stopped" text
  - Starting: Yellow dot + "Starting..." text
- Stop/Start server button (small, icon-only)

**Right section:**
- Window controls: Minimize, Maximize, Close (custom SVG icons, 28x28px buttons)
- Close button: hover shows red background

---

## 3. Activity Rail (48px)

Narrow vertical column of icon buttons. Switches sidebar content.

**Top section (main navigation):**

| Icon | Section ID | Label |
|-|-|-|
| Radio | feed | Request Feed |
| Globe | endpoints | Endpoints (default) |
| Disc | recordings | Recordings |
| GitBranch | flows | Flows |
| Variable | environments | Environments |
| ArrowDownUp | import-export | Import / Export |

**Bottom section (after flex spacer):**

| Icon | Section ID | Label |
|-|-|-|
| Tunnel | tunnel | Tunnel |
| Settings | settings | Settings |

**Button states:**
- Default: `text-text-2`
- Hover: `text-text-0 bg-bg-hover`
- Active: `text-accent bg-accent/15`

Each button is 36x36px with a Tooltip on the right side (300ms delay). Icons from lucide-react, 18px.

---

## 4. Sidebar (220px)

Context-sensitive panel. Content switches based on active rail section. Collapsible (hidden when collapsed, activity rail remains).

**Header (40px):** Section title (uppercase, 10px, tracking-wider, text-text-1) + section-specific action buttons.

**Search input:** Appears at top of sections that need it (endpoints, feed, recordings). Uses shadcn Input with search icon. Supports combined filtering -- see Section 4.1.

### 4.1 Endpoint List Sidebar (default)

**Grouping toggle:** Three buttons in the sidebar header: `Type | Resource | Folder`. Renders as a segmented control (shadcn ToggleGroup or custom). Persisted in uiStore.

#### Type View (default)

Four collapsible sections (VS Code-style: arrow + title + count badge):

1. **Mock ({count})** -- Each item: colored method badge + path (truncated)
2. **Proxy ({count})** -- Each item: method badge + path + mode tag (`live` green, `rec` red pulsing, `replay` purple)
3. **Webhook ({count})** -- Each item: `WH` badge (purple) + path + capture count badge
4. **Flows ({count})** -- Each item: flow icon + name + enabled/disabled indicator

#### Resource View

Auto-grouped by API resource detected from path:
- Extract the meaningful resource segment from the path (e.g., `/api/users/{id}` -> "Users", `/api/v2/orders` -> "Orders")
- Capitalize and pluralize the segment
- Endpoints that don't fit a pattern go in "Ungrouped"
- Each group is a collapsible section: resource name + count badge
- Within each group: method badge + full path, sorted by method then path
- Groups sorted alphabetically

#### Folder View

Groups by the `folder_path` field on each endpoint:
- User-defined folders shown as collapsible sections
- Endpoints with empty `folder_path` go in "Ungrouped"
- Drag endpoints between folders (updates `folder_path` via IPC)
- Right-click folder header: rename, delete (moves endpoints to Ungrouped)
- "New Folder" button in sidebar header

**Search/filter bar:**
- Type `GET` or `POST` etc. -> filters by HTTP method
- Type a path fragment like `users` -> filters by path content
- Type a group/folder name -> filters by group
- Combine: `GET users` -> GET endpoints containing "users"
- Method keywords are case-insensitive and recognized: GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD

**Endpoint item states:**
- Default: transparent background
- Hover: `bg-bg-hover`
- Selected: `bg-accent/10` with 2px left accent border
- Disabled: `opacity-50`

**Context menu (right-click):** Edit, Duplicate, Delete, Move to Folder, Enable/Disable.

**Footer:** "+ New Endpoint" button (full-width, outlined).

### 4.2 Request Feed Sidebar

When rail section = "feed":
- Filter buttons: All | Mock | Proxy | Webhook | Errors (toggle chips)
- Status code filter: checkboxes for 2xx, 3xx, 4xx, 5xx
- Date range picker (optional)
- "Clear Feed" destructive button

### 4.3 Recording Sidebar

When rail section = "recordings":
- List of recording sessions (grouped by endpoint)
- Each session: timestamp, request count, duration
- Replay controls: play, speed selector (1x, 2x, 5x), target URL override
- "Generate Mocks" button per session

### 4.4 Environment Sidebar

When rail section = "environments":
- List of environments (global + project-scoped)
- Active environment indicated with radio button
- Click to select and show variable editor in main panel
- "+ New Environment" button

### 4.5 Import/Export Sidebar

When rail section = "import-export":
- Import section: buttons for OpenAPI, Postman, cURL, Archive, API Registry
- Export section: buttons for OpenAPI, Archive, Docker
- Recent import/export history list

### 4.6 Tunnel Sidebar

When rail section = "tunnel":
- Provider detection status (cloudflared/ngrok)
- Download button if binary not found
- Start/Stop tunnel button
- Copyable public URL pill when connected
- Connection status and duration

### 4.7 Settings Sidebar

When rail section = "settings":
- Grouped sections rendered in sidebar with controls:
  - **General:** Theme (dark/light/system), default port, close to tray, start on boot
  - **Editor:** Scrollbar always visible, animations, confirm before delete
  - **Updates:** Check on launch, auto-download, auto-install
  - **MCP:** Port, auto-start, logging mode
  - **Developer:** Developer mode (activated by triple-click version), error reporting
  - **License:** Current tier, activation, machine ID
  - **About:** Version, links

---

## 5. Command Palette

Full `cmdk`-based command palette. Triggered by Ctrl+K (or Cmd+K on Mac).

Uses the shadcn Command component (wraps cmdk). Opens as a centered overlay dialog with a search input.

**Available commands:**

| Category | Commands |
|-|-|
| Navigation | Go to Endpoints, Go to Feed, Go to Flows, Go to Environments, Go to Settings, Go to Import/Export, Go to Tunnel |
| Endpoints | New Mock Endpoint, New Proxy Endpoint, New Webhook Endpoint, Search Endpoints... |
| Projects | Switch Project..., New Project, Project Settings |
| Server | Start Server, Stop Server, Restart Server |
| Environment | Switch Environment..., New Environment |
| Import | Import OpenAPI, Import Postman, Import cURL |
| Export | Export OpenAPI, Export Archive, Export Docker |
| Tools | Toggle Tunnel, Toggle MCP Server, Generate TLS Certificate |
| View | Toggle Sidebar, Toggle Theme |

**Behavior:**
- Fuzzy search across all command names
- Group headers in results (Navigation, Endpoints, Projects, etc.)
- Keyboard navigation (up/down arrows, Enter to execute)
- Recently used commands appear first
- Escape or click outside to close
- Each command has a subtle keyboard shortcut hint on the right (if one exists)

---

## 6. Main Panel Area

Uses `react-resizable-panels` with a horizontal split as the root, and a vertical split in the right pane.

### Default Layout

```
+---------------------------+--------------------+
|                           |     Inspector      |
|     Request Feed          |     (60%)          |
|     (55%)                 +--------------------+
|                           |     Terminal       |
|                           |     (40%)          |
+---------------------------+--------------------+
```

**Resize handles:** 1px wide (4px hover zone), bg-border default, bg-accent on hover/active. Smooth transition.

**Panel minimum sizes:** Feed 30%, secondary column 25%, inspector 20%, terminal 15%.

**When endpoint is selected:** The primary panel (left) switches from request feed to endpoint configuration. The feed moves to a minimized state or a tab.

---

## 7. Request Feed

The primary tile. Shows real-time incoming requests.

### Feed Header (inside panel)

- Pulsing red dot (1.5s infinite) + "REQUEST FEED" title (10px uppercase)
- Request count badge
- Filter chips: All | Mock | Proxy | Webhook | Errors (toggle, multi-select)
- Search input (filters by path, method, status)
- Clear feed button (trash icon, confirm dialog)

### Feed Rows

Virtualized via `react-window` (FixedSizeList). Each row is 36px.

Row layout (left to right):
- Time (monospace, 11px, text-text-2, format: HH:MM:SS)
- Method badge (colored pill, 9px bold monospace):
  - GET = green
  - POST = accent/blue
  - PUT = yellow
  - PATCH = yellow
  - DELETE = red
  - OPTIONS = text-text-2
  - HEAD = text-text-2
- Path (truncated with ellipsis, monospace, 11px). Proxy paths tinted teal. Webhook paths tinted purple.
- Status code (color-coded: 2xx=green, 3xx=text-text-1, 4xx=yellow, 5xx=red)
- Duration (monospace, e.g., "12ms")
- Star toggle (appears on hover, stays visible if starred)

**Row states:**
- Default: transparent
- Hover: `bg-bg-hover`
- Selected: `bg-accent/10` with 2px left accent border

**Behavior:**
- Auto-scroll when user is at the bottom of the list. When scrolled up, show a "New requests" badge at the bottom that scrolls to newest on click.
- Click a row to select it and load details in Inspector.
- Real-time updates via Tauri event `request-logged` -> feedStore.addRequest() prepends to list.

---

## 8. Inspector

Shows details for the selected request. Right column, top panel.

### Empty State

Centered: "Select a request from the feed" (text-text-2, 13px).

### Direction Diagram

Horizontal strip at top showing the request path:

- Mock: `[Client] -> [localhost:{port}] Mock Response`
- Proxy: `[Client] -> [localhost:{port}] -> [{target_url}]`
- Webhook: `[Client] -> [localhost:{port}] Webhook Captured`

Rendered as connected pills with arrows between them.

### Tabs (shadcn Tabs)

| Tab | Content |
|-|-|
| Overview | Key-value grid: status code, duration, timestamp, endpoint match, content-type, matched strategy. Below: response body with syntax-highlighted JSON (collapsible nodes). |
| Request | Request headers as key-value table. Query parameters as key-value table. Request body with syntax highlighting. |
| Response | Status code + text. Response headers as key-value table. Response body with syntax highlighting. |
| Matched Rule | Which endpoint matched and why: endpoint name, path pattern, response mode, which variation was selected and why. |

### JSON Viewer

Syntax-highlighted, collapsible JSON viewer:
- Keys: accent color
- Strings: green
- Numbers: yellow
- Booleans: purple
- Null: text-text-2
- Collapsible objects/arrays with line count preview when collapsed
- Click to toggle expand/collapse
- Copy button on hover for any value

---

## 9. Terminal

Right column, bottom panel. Internal command interface (NOT a pty).

### Terminal Header

"TERMINAL" title. Three tabs: Console | History | Logs.

### Console Tab

- Startup banner: "API Dev Studio v{version}" in accent color
- Blinking cursor (1s step-end animation)
- Accent-colored prompt: `apidev> `
- Input bar at bottom with monospace text input
- Command history via up/down arrow
- Tab completion for command and subcommand names

**Commands:**
- `status` -- Show server status, port, endpoint count
- `feed --last N` -- Show last N requests
- `inspect <request-id>` -- Load request in inspector
- `record start|stop` -- Control recording session
- `replay <session>` -- Replay a recording session
- `tunnel start|stop` -- Control tunnel
- `watch <pattern>` -- Filter feed by pattern
- `flow run <name>` -- Trigger a flow
- `help` -- List commands
- `clear` -- Clear console

### History Tab

Past commands with timestamps. Click to re-execute.

### Logs Tab

Live server log stream. Filterable by level (info, warn, error). Color-coded: info=text-text-1, warn=yellow, error=red.

---

## 10. Endpoint Configuration

When an endpoint is selected in the sidebar, its config panel replaces the request feed in the primary (left) panel. A "Back to Feed" button or breadcrumb at the top returns to the feed view.

### Shared Header

- Endpoint name (editable inline)
- Method selector (dropdown, colored to match method)
- Path input with `{param}` syntax highlighting
- Enabled/disabled toggle
- Delete button (with confirm)

### 10.1 Mock Endpoint Config

**Response type selector:** Four options as a segmented control: Static | Sequential | Random | Conditional

**Base response:**
- Status code (number input, 100-599)
- Response headers (key-value editor: add/remove rows, environment variable highlighting)
- Response body (code editor area with Handlebars syntax awareness, monospace)
- Delay (optional, milliseconds input)

**Template preview:** Split view option showing the template on the left and rendered output on the right using sample data.

**Template helper reference:** Collapsible section listing available helpers: `{{params.id}}`, `{{query.filter}}`, `{{body.name}}`, `{{headers.authorization}}`, `{{env.VAR}}`, `{{uuid}}`, `{{name}}`, `{{email}}`, etc.

**Response Variations (vertical card stack):**

The variations section sits below the base response. Each variation is a card in a vertical stack.

Card layout:
- **Collapsed (default):** Drag handle (left) | Status code badge | Body preview (first 40 chars, monospace, truncated) | Expand chevron (right)
- **Expanded:** Full editor matching base response fields (status, headers, body, delay) + variation-specific fields:
  - Sequential mode: order number (drag to reorder)
  - Random mode: weight (u8 input, 0-255)
  - Conditional mode: condition expression text input

**Strategy selector** sits above the card stack as a segmented control. Changing strategy shows/hides relevant fields on each card.

**"+ Add Variation" button** at the bottom of the stack.

**Drag-to-reorder:** Cards have a grip handle on the left. Drag to reorder. Reorder matters for sequential mode (execution order) and conditional mode (evaluation order -- first match wins).

**Callbacks section:** Below variations. List of fire-and-forget HTTP callbacks triggered after the response is sent. Each callback: method, URL, headers, body (Handlebars template), delay.

### 10.2 Proxy Endpoint Config

**Target URL:** Text input with environment variable pill rendering (see Section 15).

**Mode toggle:** Live | Mock (segmented control).

**Live mode settings:**
- Authentication: None | Bearer (token input) | Basic (username + password) | API Key (header name + value)
- Path rewrite template (optional, supports `{{params.id}}`)
- Follow redirects toggle + max redirects
- Timeout (seconds)
- Record responses toggle

**Mock mode settings:**
- Selection strategy: Most Recent | Random | Sequential | Match Field
- Match field config (when Match Field selected): field path + match type

**Recording controls:**
- Start/Stop recording button (red pulsing dot when active)
- Current session info (request count, elapsed time)
- "View Recordings" link (switches to recordings sidebar)

### 10.3 Webhook Endpoint Config

- Forward URL (optional, with env variable pills)
- Forward headers toggle
- Auto-respond toggle
  - If true: custom response body editor, responds immediately, forwards in background
  - If false: waits for forwarded response, relays back
- Timeout (milliseconds)
- Recent captures list (last 10, expandable)

---

## 11. Environment Manager

Accessed via Environments sidebar section. Selected environment's variables shown in the main panel.

### Environment List (sidebar)

- Global environments (no project scope) at top
- Project environments below, separated by a divider
- Active environment has a filled radio button
- Click to select as active (changes take effect immediately on running servers)
- Each item: name + variable count badge
- Context menu: Rename, Duplicate, Delete

### Variable Editor (main panel)

Inline-editable table:

| Column | Width | Behavior |
|-|-|-|
| Key | 30% | Text input, no spaces allowed |
| Value | 50% | Text input, masked if secret (dots), reveal on hover |
| Secret | 10% | Toggle (lock icon) |
| Enabled | 10% | Toggle (checkbox) |

- Disabled variables shown with `opacity-50` and strikethrough key
- Secret values are redacted in error reports and exports
- Add row button at bottom
- Delete row button on hover (right side, trash icon)
- Changes auto-save with 500ms debounce

### Environment Variable Pills (URL inputs throughout the app)

Any text input that supports environment variables renders `{{env.VAR_NAME}}` as inline pills:

- Pill appearance: rounded background (`bg-accent-soft`), `text-accent`, monospace, slightly smaller font
- Hover: tooltip showing the resolved value from the active environment (e.g., "https://api.stripe.com")
- Unresolved variables (no matching key in active environment): pill turns `bg-red-soft text-red` with tooltip "Variable not found in active environment"
- Click pill: select the variable text for editing
- Typing `{{` triggers autocomplete dropdown showing available environment variable keys

---

## 12. Flow Editor

Opt-in panel. Opens when a flow is selected from the sidebar. Built on `@xyflow/react`.

### Canvas

- SVG dot grid background (20px spacing, subtle dots)
- Zoom: 30% to 200% (scroll wheel + pinch)
- Pan: click-drag on background
- Selection: click node, Shift+click for multi-select, drag rectangle for box select

### Toolbar (glassmorphism overlay at top of canvas)

Left: Add Node dropdown (Trigger, Response, Action), zoom controls (+/- buttons, fit-to-view).

Center: Flow name (editable), validation indicator (green check when valid, yellow warning with issue count when invalid).

Right: Play button (green, disabled when invalid), Record button (red), Save button.

### Node Types

All nodes share a common chrome: 28px header with type-colored left border, status dot, label (truncatable), collapse toggle. Body is type-specific. Ports are 8px circles. Selected state: accent border + drop shadow glow.

| Type | Color | Input Ports | Output Ports | Body Content |
|-|-|-|-|-|
| Trigger | Green | None | 1 | Endpoint selector (method + path) |
| Response | Accent/Blue | 1 | 1 | Status code, body preview. Auto-promotes to Branch when variation added. |
| Branch | Yellow | 1 | N (one per variation) | Strategy selector + variation list |
| Action | Teal | 1 | 2 (success, failure) | HTTP method + URL + body preview |

**Delay:** Each node has an optional delay config: none (0ms), fixed (e.g., 150ms), or random range (50-200ms). Shown as a small clock icon + value below the node header.

### Connections

SVG cubic bezier curves. Color matches source node type. Animated dashes (0.8s linear). Stroke width 2px, opacity 0.6 (1.0 on hover). Click to select (shows delete button).

### Validation (continuous, on every change)

1. Exactly one Trigger node
2. No severed connections (red dashed line with X marker if a connected node was deleted)
3. No orphan nodes (yellow warning border if no connections)
4. All output ports connected (yellow warning dot on unconnected port)
5. No circular references (DAG only)

### Play Mode

Toolbar play button triggers flow execution. Visual feedback:
- Waiting: default state
- Active: pulsing glow on current node
- Passed: green check overlay
- Failed: red X overlay
- Connections animate faster on the active path
- Summary in toolbar: "Step 2/4 -- Sending callback..."
- Click a node during/after execution to see details in inspector

### Recording Mode

Record button starts cloudflared tunnel and enters capture mode:
- Pulsing red dot in toolbar
- Public URL displayed (copyable)
- Elapsed time counter
- Live capture list below canvas
- Stop button ends recording

After recording stops, each captured request shows three actions: "Create Node" | "Add to Existing" | "Ignore".

---

## 13. Import/Export

### Import Flow (multi-step dialog)

1. **Format selection:** OpenAPI, Postman Collection, cURL, Project Archive, API Registry
2. **Source selection:**
   - OpenAPI: File picker OR URL input
   - Postman: File picker
   - cURL: Paste area (multi-line text input)
   - Archive: File picker (`.apidev.zip`)
   - Registry: Browse catalog with search
3. **Preview:** List of endpoints that will be created. Checkboxes to include/exclude. Warnings for untranslatable features (Postman).
4. **Confirm:** Import button. Progress indicator for large imports.

### Export Flow

1. **Format selection:** OpenAPI (JSON/YAML), Project Archive, Docker Package
2. **Preview:** Generated output preview
3. **Save:** Native file dialog

---

## 14. Contract Validation

Available when an OpenAPI spec is linked to a project (via project settings).

### Spec Management

- Import spec from file or URL
- Spec hash tracked for drift detection
- "Check for Drift" button compares current hash against stored hash

### Validation Display

Per-request validation results shown in the inspector's "Matched Rule" tab:
- Path exists in spec: pass/fail
- Method allowed: pass/fail
- Required parameters present: pass/fail with list
- Request body matches schema: pass/fail with diff
- Response status expected: pass/fail

Overall project summary: pass/warning/fail count across all endpoints.

---

## 15. Licensing UI

### LicenseGate Component

Wrapper component that checks `licenseStore.canUse(feature)` before rendering children. If free tier, shows an upgrade prompt instead:

- Feature name and brief description
- "Upgrade to Pro" button
- Pricing: "$29 early access" (configurable)
- Activation options: license key entry OR email verification

### Gated Features

| Feature | Gate |
|-|-|
| >3 projects | Pro |
| >10 endpoints per project | Pro |
| >500 requests in history | Pro |
| Flows | Pro |
| Multiple environments | Pro |
| Contract validation | Pro |
| Tunnel management | Pro |
| Multiple windows | Pro |

### Activation Flow

1. Enter license key OR email address
2. Backend calls `api.apidevstudio.com` with key/email + machine ID
3. Polling/waiting state with spinner
4. Success: Pro tier activated, gates removed
5. Failure: Error message with retry option

---

## 16. In-App Documentation

Markdown documentation files from the `documentation/` directory are bundled with the app and rendered in-app.

### Access Points

- Help menu item in command palette
- "?" button in titlebar or status bar
- Contextual "Learn more" links throughout the UI

### Docs Viewer

Opens as a panel (can replace main content area or open as a dialog):
- Sidebar: Table of contents generated from markdown headings
- Content: Rendered markdown with syntax-highlighted code blocks
- Search: Full-text search across all docs
- Navigation: Back/forward, breadcrumbs

---

## 17. MCP Server Panel

Accessed via sidebar when a dedicated section is added, or from Settings.

- Start/Stop MCP server button
- Connection info: port, HTTP URL (`http://localhost:{port}/mcp`), SSE URL
- Copyable connection config snippet for Claude Code / Cursor
- Live log viewer with level filtering (info/warn/error)
- Clear logs button
- Log mode selector: Off | Rolling (ring buffer) | Persist (files)

---

## 18. Tunnel Panel

Accessed via Tunnel sidebar section.

- Detected provider: cloudflared or ngrok (with version)
- Binary status: found in PATH, downloaded, or not found
- "Download cloudflared" button (if not found)
- Start/Stop button
- When connected:
  - Public URL in a copyable pill
  - Connection duration timer
  - "Open in Browser" button

---

## 19. Status Bar (26px)

Full-width bar at the bottom.

**Left section (flex, gap-3):**
- Server status: colored dot (green=running, gray=stopped) + text
- Port number (when running)
- Endpoint count: "{N} endpoints"
- Request count: "{N} requests" (comma-formatted for large numbers)
- HTTPS status indicator (lock icon, green when active)
- Tunnel status indicator (globe icon, green when connected)

**Right section:**
- License tier badge: "Free" or "Pro"
- Theme toggle (optional -- sun/moon icon cycling dark/light/system)

All text: 11px, monospace-friendly for numbers, text-text-2. Items separated by 1px vertical dividers (border-border).

---

## 20. Theme System

Two themes: dark and light. System preference as default, user-overridable.

Applied via `data-theme` attribute on `<html>`. All colors via CSS custom properties.

### Color Tokens

**Background hierarchy (dark):**
- `--bg-inset`: #0b0d14 (deepest, titlebar/statusbar/activity rail)
- `--bg-base`: #0f1117 (app background)
- `--bg-surface`: #161822 (panel backgrounds)
- `--bg-raised`: #1c1f2e (cards, dropdowns, popovers)
- `--bg-hover`: #252940 (hover states)

**Background hierarchy (light):**
- `--bg-inset`: #edeef3
- `--bg-base`: #f5f6fa
- `--bg-surface`: #ffffff
- `--bg-raised`: #f0f1f6
- `--bg-hover`: #e4e6ee

**Text hierarchy:**
- `--text-0`: Primary text
- `--text-1`: Secondary text
- `--text-2`: Tertiary/muted text
- `--text-3`: Barely visible (disabled)

**Semantic colors (same both themes, adjusted for contrast):**
- `--accent`: Blue (primary action color, POST method)
- `--green`: Success, GET method, running state
- `--red`: Error, DELETE method, recording
- `--yellow`: Warning, PUT/PATCH method
- `--purple`: Webhook, boolean values
- `--teal`: Proxy, info

Each semantic color has a `-soft` variant at 8-12% opacity for backgrounds.

### Typography

| Token | Stack | Usage |
|-|-|-|
| `--sans` | Inter, -apple-system, Segoe UI, sans-serif | UI text |
| `--mono` | SF Mono, Cascadia Code, JetBrains Mono, monospace | Paths, URLs, JSON, terminal, code |

Base size: 13px, line-height 1.5.

| Context | Size |
|-|-|
| Section titles, badges, method badges | 10px |
| Body text, feed rows, status bar | 11px |
| Project name, search inputs, form labels | 12px |
| Dialog headings | 14px |

### Design Tokens

| Token | Value |
|-|-|
| Default border radius | 6px |
| Panel border radius | 8px |
| Badge radius | 3px |
| Pill radius | 9999px (full round) |
| Border color | `--border` (subtle, ~10% white in dark, ~10% black in light) |

---

## 21. Keyboard Shortcuts

| Shortcut | Action |
|-|-|
| Ctrl/Cmd + K | Open command palette |
| Ctrl/Cmd + N | New endpoint |
| Ctrl/Cmd + Enter | Start/stop server |
| Ctrl/Cmd + Z | Undo |
| Ctrl/Cmd + Shift + Z | Redo |
| Ctrl/Cmd + , | Open settings |
| Ctrl/Cmd + Shift + B | Manual bug report |
| Ctrl/Cmd + Shift + D | Toggle developer mode |
| Escape | Close palette, close modal, deselect, exit maximize |
| Delete | Delete selected item (with confirm if enabled) |
| Ctrl/Cmd + 1-8 | Switch to activity rail section 1-8 |

---

## 22. Animations

All animations respect `prefers-reduced-motion`. When reduced motion is preferred, replace animations with instant state changes.

| Animation | Duration | Easing | Usage |
|-|-|-|-|
| Server status pulse | 2s | ease-in-out, infinite | Green dot when server running |
| Feed live dot | 1.5s | ease-in-out, infinite | Red dot in feed header |
| Terminal cursor blink | 1s | step-end, infinite | Blinking cursor |
| Flow connection dash | 0.8s | linear, infinite | Animated dashes on edges |
| Recording indicator | 2s | ease-in-out, infinite | Red dot when recording |
| Hover/active transitions | 120-150ms | ease | Background color, border, opacity |
| Panel collapse | 200ms | ease-out | Sidebar collapse/expand |

Animate only `transform` and `opacity` for compositor-friendly rendering. Never animate layout properties (`width`, `height`, `top`, `left`). Never use `transition: all`.

---

## 23. Accessibility

- All interactive elements keyboard-accessible with visible focus rings (`:focus-visible`)
- Focus trap in modals and command palette
- `aria-label` on all icon-only buttons
- Feed rows keyboard-navigable (arrow keys to move, Enter to select)
- Color is never the sole indicator (method badges have text, not just color)
- Tooltips on abbreviated elements
- `prefers-reduced-motion` respected
- Minimum touch/click target: 24px (44px on mobile if ever relevant)
- Skip to content link (hidden until focused)
- Proper heading hierarchy
- `aria-live="polite"` for toast notifications and feed updates

---

## 24. Error Handling & Crash Reports

### User-Facing Errors

- IPC errors surface via toast notifications (Sonner, bottom-right, auto-dismiss 5s)
- Network errors in proxy mode shown inline on the endpoint config
- Validation errors shown inline next to the relevant field
- Loading states: skeleton placeholders for lists, spinner for actions
- Empty states: centered message with icon and action button (e.g., "No endpoints yet. Create one.")

### Crash Reports (no telemetry)

Nothing is ever sent automatically. Zero telemetry. Crash reports are generated and stored locally. The user decides whether to share them.

**Collection triggers:**
- Rust panic (global panic hook captures stack trace)
- Unhandled JS error (frontend catches and saves via `errorCommands.reportJsError()`)
- Manual trigger (Ctrl+Shift+B)
- Frontend breadcrumb ring buffer (1,000 events) tracks recent actions for context

**Report contents:** App metadata, platform info, error details (type, message, stack trace, source location), application state snapshot, last 1,000 breadcrumbs, recent HTTP activity, system diagnostics.

**Privacy redaction (applied before report is viewable):** Authorization headers, API keys/tokens, cookie values, secret environment variable values, and license keys are stripped.

**Report storage:** Saved locally at `{app-data-dir}/error_reports/{report-id}/` with `report.json`, `breadcrumbs.json`, `state.json`, and `redacted.json` (the version safe for sharing).

**User flow for sharing:**
1. Crash occurs -> toast notification: "Something went wrong. A crash report has been saved."
2. User can view saved reports via Settings > Developer > Error Reports
3. Report viewer shows the redacted version with expandable sections
4. "Upload Report" button sends the redacted report to `api.apidevstudio.com/reports`
5. After upload: confirmation with a report ID they can reference in support requests
6. "Export as File" alternative: saves the redacted JSON to a user-chosen location for manual sharing (email, GitHub issue, etc.)

---

## 25. State Persistence

UI state persisted per-project and restored on launch:

- Tiling layout (panel sizes, which panels are visible)
- Active sidebar section
- Collapsed sidebar sections
- Selected endpoint ID
- Selected request ID
- Inspector active tab
- Feed filter state
- Terminal history
- Flow editor viewport (zoom, pan) per flow

**Mechanism:** Debounced saves (1 second) via IPC to the `ui_state` table in project.db. Restored before first render when switching projects.
