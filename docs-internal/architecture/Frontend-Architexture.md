# API Dev Studio — UI Concept Specification

This document describes the UI design for API Dev Studio, a desktop application built for developers who need to simulate, proxy, and inspect APIs during local development. The design was iterated through 10+ concept rounds and refined into a single unified workbench layout.

Use this specification to implement the UI in a desktop application framework (Tauri, Electron, etc.). The HTML prototype is at `concept-unified-workbench.html` for visual reference.

---

## What This Application Is

API Dev Studio is a **local development simulation server**. Developers point their code at `localhost:4200` to get fake API responses, proxy to real APIs, or capture webhooks. It is NOT an API management or editing tool — it is a tool where the **request feed** (watching your app hit the fake server) is the **primary experience**, not endpoint configuration.

This distinction is critical to every layout decision below: the feed is always the largest, most prominent panel. Endpoint configuration is secondary — accessed via sidebar or inspector.

---

## App Shell — CSS Grid Layout

The entire application is a single full-viewport grid:

```
grid-template-rows:    38px  1fr  26px
grid-template-columns: 48px  220px  1fr
```

This creates five zones:

| Zone | Grid Position | Description |
|------|--------------|-------------|
| **Titlebar** | row 1, col 1/-1 (full width) | Brand, project, URL, environment, server status |
| **Activity Rail** | row 2, col 1 | Narrow icon-only navigation |
| **Sidebar** | row 2, col 2 | Endpoint list with collapsible sections |
| **Content Area** | row 2, col 3 | Tiling window manager with resizable panels |
| **Status Bar** | row 3, col 1/-1 (full width) | Running state, port, stats, license |

All zones are fixed in position. Only the content area contains user-rearrangeable tiles.

---

## Titlebar (38px height)

A horizontal bar spanning the full window width. Contains, left to right:

1. **Brand** — "API DEV STUDIO" in uppercase, 11px, bold, letter-spacing 1px, accent color (`#6c8aff`). This is the product name, always visible.

2. **Separator** — A 1px-wide, 14px-tall vertical line in border color.

3. **Project Name** — The current project name (e.g., "Stripe Integration"). Regular weight for the label, medium weight for the name. 12px.

4. **URL Pill** — A monospace-font pill showing `http://localhost:4200`. Styled as a bordered rounded box with a subtle "Click to copy" hint. On click, copies the URL to clipboard and briefly shows "Copied!" in green. This is a critical UX element — developers constantly need this URL to point their code at the server.

5. **Environment Tag** — A small pill/badge showing the active environment (e.g., "staging"). Accent-colored background at ~8% opacity, accent text, 10px, rounded.

6. **Right-aligned section** — Contains:
   - Status indicator: a pulsing green dot + "Listening" text when the server is running
   - "Stop Server" button: a small danger-styled button (red border/text)

The titlebar background is `--bg-surface` with a bottom border.

---

## Activity Rail (48px wide)

A narrow vertical column of icon buttons on the far left. Each button is 36x36px, centered in the 48px column. Only icons, no text labels (tooltips on hover).

Buttons from top to bottom:
1. **Request Feed** (default active) — grid/list icon
2. **Endpoints** — grid/module icon
3. **Recordings** — record dot icon
4. **Flows** — flow/branch icon
5. **Environments** — `{ }` braces icon
6. **Import/Export** — up/down arrows icon

After a flexible spacer:
7. **Tunnel** — lightning bolt icon
8. **Settings** — gear icon

**States:**
- Default: `--text-2` color (muted)
- Hover: `--bg-hover` background, `--text-1` color
- Active: `--bg-hover` background, `--accent` color (`#6c8aff`)

The rail has a right border separating it from the sidebar.

**Behavior:** Clicking a rail button switches the sidebar content to show the relevant section. The Flows button also toggles the Flow Visualizer tile in the content area.

---

## Sidebar (220px wide)

A vertical panel between the rail and the content area.

### Search Input
At the top, an 8px-margin search input: "Search endpoints..." placeholder. Dark inset background, border highlights to accent on focus. 12px font.

### Collapsible Sections
Below the search, a scrollable list with four VS Code-style collapsible sections. Each section has:

- **Header row**: A small arrow (▾/▸), section name, and count badge. 11px bold, `--text-1` color, letter-spacing 0.3px. Clicking toggles collapse.
- **Items list**: Endpoint entries with method badges and paths.

The four sections:

#### 1. Mock (count)
Endpoint items showing:
- Method badge: colored pill (GET=green, POST=blue, PUT=yellow, DEL=red), 9px bold monospace, min-width 28px
- Path: monospace 11px, `--text-1` color, highlights to `--text-0` on hover
- Selected state: `--bg-hover` background, `--text-0` color

#### 2. Proxy (count)
Same method badges, plus a **mode tag** on the right side of each item. Each proxy endpoint may target a different host, so the section header shows only "Proxy" — the target host is displayed per-item in the path or inspector, not in the section header.
- `→ live` — green text, the request passes through to the real API
- `⏺ rec` — red text with pulse animation, actively recording responses
- `↻ replay` — purple text, serving recorded responses

#### 3. Webhook Listeners (count)
Method badge shows "WH" in purple (`--purple` bg soft). Each item shows a captured-count badge on the right (teal pill with count, e.g., "84").

#### 4. Flows (count)
Items styled differently — sans-serif font, 12px, with a flow icon prefix (⇶). Clicking a flow name opens the Flow Visualizer in the content area.

### Item Interaction
- Clicking an endpoint item selects it (shows in inspector)
- The selected item gets `--bg-hover` background

---

## Content Area — Tiling Window Manager

The content area fills the remaining space (row 2, col 3). It implements a **tiling window manager** where panels are arranged in nested horizontal/vertical splits with draggable resize handles.

### Architecture

The tiling tree is built from three primitives:

1. **Split containers** (`.split`) — Flex containers that hold tiles and other splits. Direction is either horizontal (`.split-h`, flex-direction: row) or vertical (`.split-v`, flex-direction: column).

2. **Resize handles** — 5px-wide (horizontal) or 5px-tall (vertical) dividers between siblings. Highlight to accent color on hover. Show a subtle center notch indicator.

3. **Tiles** — The actual content panels. Each tile uses `flex: var(--flex, 1)` to participate in the flex layout. The `--flex` CSS custom property is dynamically updated during resize.

### Default Layout

```
┌─────────────────────────┬────────────────────┐
│                         │     Inspector       │
│                         │     (--flex: 1.2)   │
│     Request Feed        ├─[resize-handle-v]───┤
│     (--flex: 1.5)       │     Terminal        │
│                         │     (--flex: 1)     │
└─────────────────────────┴────────────────────┘
         [resize-handle-h]

Root: split-h
  ├── Feed tile (--flex: 1.5, ~60%)
  ├── resize-handle-h (5px, col-resize cursor)
  └── split-v (flex: 1, ~40%)
       ├── Inspector tile (--flex: 1.2, ~55%)
       ├── resize-handle-v (5px, row-resize cursor)
       └── Terminal tile (--flex: 1)
```

### Resize Behavior

When the user drags a resize handle:

1. `mousedown`: Record starting flex values of the two adjacent siblings, compute total available size (parent dimension minus handle width), compute starting pixel size of the "before" sibling.
2. `mousemove`: Calculate delta from start position. Compute new pixel sizes for both siblings (clamped to minimum 80px each). Convert back to flex values proportionally. Update `--flex` CSS custom property (for tiles) or `flex` style (for split containers).
3. `mouseup`: Remove drag state.

During drag:
- Add `user-select: none` to body to prevent text selection
- Set cursor on body to match handle direction (col-resize or row-resize)
- Disable pointer events on any iframes

The handle itself gets an `.dragging` class that highlights it in accent color.

### Tile Chrome

Every tile has the same outer structure:

```
┌─[tile-header 34px]──────────────────────────┐
│ [icon] TITLE              [⊟] [─] [□] [↗]  │
├─────────────────────────────────────────────┤
│                                             │
│              tile-body                      │
│              (scrollable)                   │
│                                             │
└─────────────────────────────────────────────┘
```

- **Header**: 34px height, flex row, bottom border. The header has `cursor: grab` (and `grabbing` when active) for future drag-to-rearrange.
- **Title**: 10px uppercase bold, letter-spacing 0.8px, `--text-1` color.
- **Action buttons** (right-aligned): 20x20px icon buttons for Split (⊟), Minimize (─), Maximize (□), Detach (↗). These are aspirational — implement as stubs initially.
- **Body**: `flex: 1`, `overflow-y: auto`, custom thin scrollbar (4px width, border-color thumb).

---

## Tile: Request Feed

The primary tile. Shows real-time incoming requests as a scrollable list.

### Header Extras
Beyond the standard tile header, the feed tile header includes:
- A pulsing red dot (live indicator)
- The title "REQUEST FEED"
- A count badge ("1,247") showing total requests
- **Filter chips**: All | Mock | Proxy | Webhook | Errors — small toggle buttons, active state gets `--bg-hover` + `--text-0` + border
- A **search/filter input** (right-aligned): small inline text input that expands slightly on focus

### Feed Rows
Each request is a single row, 26px tall, displayed as a CSS grid:

```
grid-template-columns: 52px 42px 1fr 36px 44px 18px
```

Columns:
1. **Time** — `--text-2`, monospace 11px (e.g., "14:32:01")
2. **Method** — Colored badge (same style as sidebar)
3. **Path** — `--text-0`, monospace, truncated with ellipsis. Proxy paths show in teal color with a suffix like "→ api.stripe.com" in `--text-2`. Webhook paths show in purple.
4. **Status** — Bold, color-coded: 2xx=green, 4xx=yellow, 5xx=red
5. **Duration** — `--text-2`, right-aligned (e.g., "12ms")
6. **Star** — Toggle between ☆ and ★, yellow when starred

Row states:
- Default: transparent background
- Hover: `--bg-hover`
- Selected: `--bg-raised` background + 2px left border in accent color

Clicking a row selects it and loads its details in the Inspector tile.

---

## Tile: Inspector

Shows details for the selected request from the feed.

### Direction Diagram
Below the tile header, a horizontal strip with an inset background showing the request flow direction:

```
[localhost:3000] → [localhost:4200]   Mock server
```

- Source node: green-soft background, green text
- Destination node: accent-soft background, accent text
- For proxy requests, it extends: `[localhost:3000] → [localhost:4200] → [api.stripe.com]`

### Tabs
A horizontal tab bar with bottom-border highlight for the active tab:
- **Overview** — Summary key-value pairs + response body JSON preview
- **Request** — Request headers as key-value pairs
- **Response** — Response headers as key-value pairs
- **Matched Rule** — Which endpoint/rule matched this request

### Overview Panel Content
Key-value grid (110px label column + flexible value column):
- Status, Duration, Timestamp, Strategy, Content-Type, Matched pattern

Below the KV grid:
- "Response Body" label
- JSON block: monospace, inset background, with syntax highlighting:
  - Keys: accent color
  - Strings: green
  - Numbers: yellow
  - Booleans: purple

An "Edit Endpoint →" link at the bottom opens the endpoint configuration.

---

## Tile: Terminal

An integrated CLI terminal for the API Dev Studio command-line tool.

### Header Extras
The terminal tile header includes tab toggles: Console | History | Logs (10px, styled as small pills).

### Terminal Body
Dark inset background, monospace 11px, line-height 1.7. Shows:
- A startup banner: "API Dev Studio v2.4.0"
- Command history with prompt character (❯) in accent color and command text in `--text-0`
- Command output indented below each command
- A blinking cursor block (7x14px, accent color, 1s step blink animation)

### Input Bar
At the bottom, a separate input row:
- Prompt character (❯) in accent
- Text input (monospace, no visible border)
- Right-aligned hint text: "Tab complete · ↑ history" in `--text-3`

### CLI Commands (for display/demo purposes)
The terminal should support the application's CLI commands:
- `status` — Show server state, endpoint counts
- `feed --last N` — Show recent N requests
- `inspect <request-id>` — Show request details
- `record start|stop` — Control proxy recording
- `replay <session>` — Replay a recording session
- `tunnel start|stop` — Control tunnel
- `watch <pattern>` — Watch requests matching a pattern

---

## Tile: Flow Visualizer

A graphical node-based editor for Flows, inspired by Unreal Engine's Blueprint system. This tile is **not shown by default** — it appears when the user clicks a flow in the sidebar or toggles the Flows rail button.

### Injection into Tiling Tree
When activated, the flow visualizer tile is injected into the right split (between the Inspector and Terminal tiles), with a new resize handle. The inspector shrinks to accommodate it. When deactivated, it removes itself and the handle, and the inspector expands back.

Store the flow tile markup in a `<template>` element and clone it on activation.

### Canvas
The tile body is an SVG canvas with:

- **Dot grid background**: SVG pattern of small dots at 20px spacing, ~30% opacity, creating a subtle graph-paper effect
- **Glassmorphism toolbar overlay**: Positioned absolutely at the top of the canvas, semi-transparent background (rgba with ~85% opacity), backdrop-filter blur, border, rounded corners. Contains:
  - Zoom controls: [−] [100%] [+] buttons
  - "Fit to View" button
  - **Play button** (▶): Executes the flow. Green accent, triggers the play mode (see Play Mode below).
  - **Record button** (⏺): Starts recording mode (see Recording below). Red when active.
  - Flexible spacer
  - Flow name label (accent color, 12px bold)
  - **Validation indicator**: Shows ✓ (green) when flow is valid, or ⚠ (yellow) with error count when invalid
  - "Add Node +" button (accent-colored border)

---

### Node Types

There are four node types. All share the same chrome (header, resize handles, collapse toggle) but differ in port configuration and color.

#### 1. Trigger Node
- **Color**: `--green` (#34d399 dark / #0d9668 light)
- **Ports**: No input port. One output port.
- **Purpose**: Entry point of a flow. Represents "when this request arrives."
- **Body**: Shows the listened method + path, and the trigger condition.
- Every flow must have exactly one Trigger node.

#### 2. Response Node
- **Color**: `--accent` (#6c8aff dark / #4a6cf0 light)
- **Ports**: One input port. One output port.
- **Purpose**: Returns a single mock response to the caller.
- **Body**: Shows status code, content-type, and delay.
- **Promotion**: Adding a variation to a Response node automatically promotes it to a Branch node. This is seamless — the node gains additional output ports.

#### 3. Branch Node
- **Color**: `--yellow` (#fbbf24 dark / #b45309 light)
- **Ports**: One input port. **Multiple output ports**, stacked vertically on the right edge. Each port is labeled with its variation (e.g., "200 OK · 80%", "500 Error · 20%").
- **Purpose**: Handles response variations. The strategy (weighted random, conditional, sequential) determines which output fires.
- **Body**: Shows the strategy name and a summary of variations.
- **Demotion**: Removing all variations except one demotes it back to a Response node.
- **Height**: Grows taller as variations are added. Each output port adds ~20px to the node height.

#### 4. Action Node
- **Color**: `--teal` (#2dd4bf dark / #0d9488 light)
- **Ports**: One input port. **Two output ports**: "success" (green-tinted) and "failure" (red-tinted), stacked vertically.
- **Purpose**: An outbound HTTP call the server makes as a step in the flow (e.g., POST to Stripe, callback to frontend).
- **Body**: Shows target URL, method, and expected status.

---

### Node Chrome (shared by all types)

#### Structure
```
┌──────────────────────────────────────┐
│ ● METHOD /path/that/trun…  [▾] [◇]  │  ← Header (28px)
├──────────────────────────────────────┤
│ Strategy: Weighted Random            │
│ Delay: 0ms (or 50-200ms)            │  ← Body (auto-height)
│ Variations: 3                        │
○─── 200 OK · 80%                      ○  ← Output ports (Branch/Action)
○─── 422 Error · 15%                   ○
○─── 500 Error · 5%                    ○
└──────────────────────────────────────┘
[▾] = collapse toggle    [◇] = resize handle
```

#### Header (28px)
- Type-colored overlay at 15% opacity
- Status dot (8px circle, type color)
- **Header text**: 11px bold, `METHOD /path`. **Truncated with ellipsis** based on current node width. The SVG text element uses a `<clipPath>` matching the node width minus padding (24px left for dot, 40px right for buttons).
- **Collapse toggle** (▾/▸): Small chevron button. Toggles between expanded and collapsed state.
- **Resize grip** (◇): Indicates horizontal resizability.

#### Body
- 10px, `--text-1` color
- Content varies by node type
- Height is automatic based on content + port count

#### Collapsed State
- Node shrinks to just the header bar (28px tall)
- Ports remain visible at fixed positions on the left/right edges so connections stay valid
- Ports compress to a tighter vertical spacing when collapsed
- A collapsed node with multiple output ports shows them stacked at the bottom edge of the 28px header

#### Resizing
- **Horizontal resize**: Drag handle on the right edge of the node. Width range: 140px min, 180px default, 300px max.
- **Height**: Auto-calculated from body content + number of ports. Not manually resizable.
- On resize, header text re-truncates to fit the new width.

#### Ports
- 8px-diameter circles on the left (input) and right (output) edges
- Dark fill (`--bg-inset` dark / `--bg-surface` light) with type-colored 2px stroke
- `cursor: crosshair` for connection drawing
- **Port labels** (Branch/Action only): 9px text to the left of output ports, showing the variation name or "success"/"failure"

#### Selected State
- Accent-colored stroke replaces `--border` stroke
- Drop-shadow glow: `drop-shadow(0 0 6px rgba(accent, .3))`

---

### Delay Model

Every node has a delay property (not a separate node type). Delay is applied before the node's action executes.

- **Default**: `0ms` (no delay)
- **Fixed delay**: A single value, e.g., `150ms`
- **Random range**: Min and max values, e.g., `50-200ms`. The server picks a random value in this range each time to simulate network congestion.
- **Per-variation override** (Branch nodes only): Each variation inherits the node's delay by default but can override it. For example, the "200 OK" variation might use `0ms` while the "500 Error" variation uses `2000ms` to simulate a timeout.

Delay is shown in the node body as:
- `Delay: 0ms` (none)
- `Delay: 150ms` (fixed)
- `Delay: 50-200ms` (random range)
- Individual variation overrides show as small text next to the port label: `200 OK · 80% · 150ms`

---

### Connections (Bezier Curves)

Connections between nodes are SVG `<path>` elements using cubic bezier curves.

For single-output nodes, the connection runs from the output port to the next node's input port:
```
M [sourceX + nodeWidth], [sourcePortY]
C [sourceX + nodeWidth + dx], [sourcePortY]
  [targetX - dx], [targetPortY]
  [targetX], [targetPortY]
```

Where `dx = abs(targetX - sourceX) * 0.5` for a smooth S-curve.

For multi-output nodes (Branch, Action), each output port has its own Y position. Connections fan out from different vertical positions on the right edge.

Connection styling:
- Stroke color matches the source node's type color. For Branch nodes, each output connection can optionally tint toward its variation meaning (green for success paths, red for error paths).
- Stroke width: 2px
- Base opacity: 0.6, hover: 1.0
- **Animated dashes**: `stroke-dasharray: 8 4`, animated via `stroke-dashoffset` keyframes (moving dashes to show data flow direction)

---

### Node Dragging
Nodes are draggable:
1. `mousedown` on a node (but NOT on a port, collapse toggle, or resize handle): capture start position, set the node as the drag target
2. `mousemove`: calculate delta from start, update the node's x/y coordinates, re-render the entire SVG (nodes + connections)
3. `mouseup`: clear drag target

The drag is zoom-aware — divide mouse deltas by the current zoom level.

### Zoom
- Range: 30% to 200%
- Implemented as a `scale()` transform on the root `<g>` element
- The toolbar displays the current zoom percentage

---

### Play Mode

Executing a flow to test it. Can be triggered two ways:

#### GUI Play
- Click the ▶ button in the flow toolbar
- The flow executes step by step. Each node lights up as it becomes active:
  - **Waiting**: Default appearance
  - **Active**: Pulsing glow in the node's type color, thicker border
  - **Passed**: Green checkmark overlay (✓) in the top-right corner, border tints green
  - **Failed**: Red X overlay (✗) in the top-right corner, border tints red
- Connections animate faster (double speed) as data flows through them
- The currently active connection path gets full opacity and a brighter stroke
- After completion, all nodes show their pass/fail state. The toolbar shows a summary: "Flow completed: 4/5 steps passed" or "Flow failed at step 3"
- Click any node to load its execution details (request/response) in the Inspector tile

#### CLI Play
- Command: `flow run <flow-name>` (e.g., `flow run checkout`)
- Output shows each step with pass/fail, timing, and status codes
- The flow visualizer (if open) animates in sync with CLI execution

---

### Recording Mode

Build or extend flows by capturing real traffic through a webhook + tunnel.

#### Starting a Recording
1. User clicks the ⏺ button in the flow toolbar (or `flow record <name>` in CLI)
2. The app creates a temporary webhook endpoint for this flow
3. The app starts a cloudflared tunnel to make the webhook publicly accessible
4. The toolbar shows: recording indicator (pulsing red dot), the **public tunnel URL** (copyable), elapsed time, and a Stop button
5. The user configures their external service (Stripe, GitHub, etc.) to POST to the tunnel URL

#### During Recording
- Each incoming request appears in a **live capture list** below the flow canvas (or as an overlay panel)
- The capture list shows: timestamp, method, path, status, and a brief body preview
- Requests are numbered in order of arrival
- The user can star/flag important requests during recording

#### Stopping a Recording
1. User clicks Stop (or `flow record stop` in CLI)
2. The tunnel shuts down
3. The capture list becomes the **recording results view**:
   - Each captured request is a clickable row
   - Clicking a row loads the full request/response details in the **Inspector tile** (headers, body, timing)
   - Each row has action buttons:
     - **"Create Node"** — Creates a new node from this captured request (auto-detects type: Action if it's an outbound call, Response if it's a reply)
     - **"Add to Existing"** — Opens a picker to select an existing node. Attaching to a Response node promotes it to a Branch node with this as a new variation.
     - **"Ignore"** — Skip this request

#### Re-recording for Variations
- The user can click ⏺ again on the same flow to record additional traffic
- The app listens on the **same webhook path** so the external service doesn't need reconfiguration
- When recording stops, the app **auto-matches** new captures to existing nodes by method + path:
  - If a capture matches an existing node's method + path, the UI pre-selects "Add to Existing" with that node highlighted
  - If no match, the UI defaults to "Create Node"
  - The user can override any auto-match decision
- Adding a second variation to a Response node automatically promotes it to a Branch node

---

### Flow Validation

Flows must be valid before they can be saved or played. Validation runs continuously as the user edits.

#### Validation Rules
1. **Exactly one Trigger node**: Every flow needs a single entry point.
2. **No severed connections**: If a node is deleted, any connections that pointed to or from it become "broken." Broken connections are rendered as **dashed red lines** terminating at a red ✗ marker where the deleted node was. The flow cannot be saved until broken connections are either reconnected to another node or explicitly removed.
3. **No orphan nodes**: Every node (except the Trigger) must have at least one input connection. Orphan nodes are highlighted with a yellow warning border.
4. **All output ports connected**: Every output port on a Branch or Action node must connect to something. Unconnected ports show a yellow warning dot.
5. **No circular references**: The flow must be a DAG (directed acyclic graph). If a connection would create a cycle, it is rejected with a visual indicator.

#### Validation UI
- The toolbar shows a validation indicator: **✓** (green) when valid, **⚠ N issues** (yellow) when invalid
- Clicking the validation indicator opens a dropdown listing each issue with a description and a "Go to" link that centers the canvas on the problematic node
- Invalid nodes have a pulsing yellow or red border (yellow for warnings like orphans, red for errors like broken connections)
- The **Save** and **Play** buttons are disabled (grayed out with tooltip "Fix N validation issues") when the flow is invalid

#### Deleting a Node
When the user deletes a node:
1. The node is removed from the canvas
2. Any connections to/from it become broken (red dashed lines)
3. The validation indicator updates to show the new issues
4. The user must either:
   - **Reconnect**: Drag from the broken connection endpoint to a new node's port
   - **Remove**: Right-click the broken connection → "Remove connection"
   - **Undo**: Ctrl+Z restores the deleted node and its connections

---

### Data Model

Nodes are stored as an array of objects:
```
{
  id, x, y, width,                          // position & size
  nodeType: 'trigger'|'response'|'branch'|'action',
  method, path,                              // endpoint identity
  color,                                     // derived from nodeType
  collapsed: false,                          // collapse state
  delay: { type: 'none'|'fixed'|'range', value: 0, min: 0, max: 0 },
  variations: [                              // Branch nodes only
    { id, label, weight, status, delay: null|{...} }   // null = inherit node delay
  ],
  targetUrl,                                 // Action nodes only (e.g., "https://api.stripe.com/v1/charges")
}
```

Connections are stored as:
```
{ from: nodeId, fromPort: 'out'|variationId|'success'|'failure', to: nodeId }
```

Rendering is a full redraw: clear SVG, draw grid pattern, draw connections (including broken ones), draw nodes, attach drag/resize handlers. This is called on every drag move, resize, and zoom change.

---

## Status Bar (26px height)

A narrow bar at the bottom spanning the full window width.

Items are separated by 1px right borders and displayed as a flex row:
1. **Running state**: Pulsing green dot + "Running" (or "Stopped" in red)
2. **Port**: "Port 4200"
3. **Endpoints**: "24 endpoints"
4. **Requests**: "1,247 requests"
5. **HTTPS**: "HTTPS: off" or "HTTPS: on"
6. **Tunnel**: "Tunnel: off" or "Tunnel: active"

Right-aligned:
7. **License**: "Pro License" or "Free"

All text is 11px, `--text-2` color. The running state uses `--green`.

---

## Color Palette

All colors are defined as CSS custom properties. The application supports both dark and light themes, switchable via a user preference (Settings > Theme: dark, light, system).

Both themes use the same CSS custom property names — only the values change. This means all component styles reference tokens like `--bg-surface` and `--text-0` without knowing which theme is active.

### Theme Switching
Apply a `data-theme="dark"` or `data-theme="light"` attribute on the root `<html>` element. Define both palettes using attribute selectors:
```css
[data-theme="dark"] { --bg-base: #0f1117; ... }
[data-theme="light"] { --bg-base: #f5f6fa; ... }
```

For "system" preference, use `prefers-color-scheme` media query as the default, overridden by explicit user choice.

---

### Dark Theme

#### Backgrounds (darkest to lightest)
| Token | Hex | Usage |
|-------|-----|-------|
| `--bg-inset` | `#0b0d14` | Terminal body, JSON blocks, search inputs, flow canvas |
| `--bg-base` | `#0f1117` | App background (body) |
| `--bg-surface` | `#161822` | Titlebar, rail, sidebar, status bar, tiles |
| `--bg-raised` | `#1c1f2e` | URL pill, buttons, feed count badges, flow nodes |
| `--bg-hover` | `#252940` | Hover states, active states, selected items |

### Borders
| Token | Hex | Usage |
|-------|-----|-------|
| `--border` | `#2a2e3f` | All divider lines, panel borders, input borders |
| `--border-active` | `#3d4366` | Hover state on buttons/inputs |

### Text (brightest to dimmest)
| Token | Hex | Usage |
|-------|-----|-------|
| `--text-0` | `#e1e4ed` | Primary text, selected items, JSON values |
| `--text-1` | `#8b8fa7` | Secondary text, labels, inactive items |
| `--text-2` | `#5c6078` | Tertiary text, timestamps, hints |
| `--text-3` | `#3e4258` | Barely visible, resize handle notches, cursor hint |

### Semantic Colors
| Token | Hex | Meaning | Soft Variant |
|-------|-----|---------|-------------|
| `--accent` | `#6c8aff` | Primary accent, links, active states, mock endpoints | `rgba(108,138,255,.08)` |
| `--green` | `#34d399` | GET method, success (2xx), running state, live mode | `rgba(52,211,153,.12)` |
| `--red` | `#f87171` | DELETE method, errors (5xx), danger buttons, recording | `rgba(248,113,113,.12)` |
| `--yellow` | `#fbbf24` | PUT method, warnings (4xx), webhook type, stars | `rgba(251,191,36,.12)` |
| `--purple` | `#a78bfa` | Webhook method badge, replay mode, booleans in JSON | `rgba(167,139,250,.1)` |
| `--teal` | `#2dd4bf` | Proxy paths, proxy type in flows, webhook count badges | `rgba(45,212,191,.1)` |

The "soft" variants are used for method badge backgrounds and node highlights — the full color at 8-12% opacity over the dark background.

---

### Light Theme

The light theme inverts the luminance hierarchy while keeping the same semantic color meanings. Semantic colors are darkened slightly to maintain WCAG AA contrast against light backgrounds.

#### Backgrounds (lightest to darkest)
| Token | Hex | Usage |
|-------|-----|-------|
| `--bg-inset` | `#edeef3` | Terminal body, JSON blocks, search inputs, flow canvas |
| `--bg-base` | `#f5f6fa` | App background (body) |
| `--bg-surface` | `#ffffff` | Titlebar, rail, sidebar, status bar, tiles |
| `--bg-raised` | `#f0f1f6` | URL pill, buttons, feed count badges, flow nodes |
| `--bg-hover` | `#e4e6ee` | Hover states, active states, selected items |

#### Borders
| Token | Hex | Usage |
|-------|-----|-------|
| `--border` | `#d4d7e3` | All divider lines, panel borders, input borders |
| `--border-active` | `#b8bdd0` | Hover state on buttons/inputs |

#### Text (darkest to lightest)
| Token | Hex | Usage |
|-------|-----|-------|
| `--text-0` | `#1a1d2e` | Primary text, selected items, JSON values |
| `--text-1` | `#4a4e66` | Secondary text, labels, inactive items |
| `--text-2` | `#7a7f9a` | Tertiary text, timestamps, hints |
| `--text-3` | `#b0b4c8` | Barely visible, resize handle notches, cursor hint |

#### Semantic Colors (darkened for light-background contrast)
| Token | Hex | Meaning | Soft Variant |
|-------|-----|---------|-------------|
| `--accent` | `#4a6cf0` | Primary accent, links, active states, mock endpoints | `rgba(74,108,240,.10)` |
| `--green` | `#0d9668` | GET method, success (2xx), running state, live mode | `rgba(13,150,104,.10)` |
| `--red` | `#dc2626` | DELETE method, errors (5xx), danger buttons, recording | `rgba(220,38,38,.08)` |
| `--yellow` | `#b45309` | PUT method, warnings (4xx), webhook type, stars | `rgba(180,83,9,.08)` |
| `--purple` | `#7c3aed` | Webhook method badge, replay mode, booleans in JSON | `rgba(124,58,237,.08)` |
| `--teal` | `#0d9488` | Proxy paths, proxy type in flows, webhook count badges | `rgba(13,148,136,.08)` |

#### Light Theme — Special Considerations

1. **Terminal tile**: In light mode, the terminal body uses `--bg-inset` (#edeef3) which is a light gray rather than near-black. The terminal cursor and prompt remain accent-colored. This keeps the terminal readable without the jarring contrast of a dark terminal embedded in a light UI.

2. **Flow visualizer canvas**: The dot grid uses `--text-3` dots on the `--bg-inset` background. Node backgrounds use `--bg-surface` (white) with `--border` strokes, making them stand out from the canvas.

3. **Flow node ports**: Port fill uses `--bg-surface` (white) instead of `--bg-inset`, so they remain visible against the lighter canvas.

4. **Shadows**: Light theme adds subtle `box-shadow: 0 1px 3px rgba(0,0,0,.06)` to tiles and the flow toolbar to create depth without relying on border contrast alone.

5. **Resize handles**: Use `--border` color by default. The accent highlight on hover/drag remains the same.

6. **Selected feed rows**: Use `--bg-hover` with a left accent border, same as dark theme but the contrast ratio changes — still clearly visible.

---

## Typography

Two font stacks:

| Token | Stack | Usage |
|-------|-------|-------|
| `--sans` | `'Inter', -apple-system, 'Segoe UI', sans-serif` | All UI text, labels, buttons |
| `--mono` | `'SF Mono', 'Cascadia Code', 'JetBrains Mono', monospace` | Paths, URLs, JSON, terminal, code |

Base font size: **13px**, line-height: **1.5**.

Key size points:
- 10px: tile titles (uppercase), method badges, environment tag, feed chips, terminal tabs, flow toolbar
- 11px: brand, most body text, feed rows, sidebar items, status bar, search inputs
- 12px: project name, sidebar search, flow name, terminal prompt

---

## Shared Design Tokens

| Token | Value | Usage |
|-------|-------|-------|
| `--r` | `6px` | Default border radius |
| Tile radius | `8px` | Tile container border radius |
| Method badge radius | `3px` | Compact rounded corners |
| Pill radius | `10px` | Environment tag, count badges |

---

## Animations

| Animation | Duration | Easing | Usage |
|-----------|----------|--------|-------|
| Pulse | 2s infinite | ease (opacity 1→0.4→1) | Server status dot, recording mode indicator |
| Feed live dot | 1.5s infinite | ease (opacity) | Feed header live indicator |
| Blink | 1s infinite | step-end (opacity 1→0) | Terminal cursor |
| Dash flow | 0.8s infinite | linear (stroke-dashoffset 0→-20) | Flow connection animated dashes |
| Transitions | 0.12-0.15s | ease | Hover states, tab underlines, color changes |

---

## Interaction Summary

| Action | Result |
|--------|--------|
| Click URL pill in titlebar | Copy localhost URL to clipboard, show "Copied!" feedback |
| Click rail button | Switch sidebar context, toggle associated tiles |
| Click sidebar section header | Collapse/expand the endpoint list |
| Click sidebar endpoint | Select it, show in inspector |
| Click sidebar flow name | Open Flow Visualizer tile, load that flow |
| Click feed row | Select it, load details in Inspector |
| Click feed star | Toggle star/bookmark on that request |
| Click feed filter chip | Filter feed to that category |
| Drag resize handle | Resize adjacent tiles proportionally (min 80px) |
| Click Flows rail button | Toggle Flow Visualizer tile on/off |
| Drag flow node | Move node, redraw all connections in real-time |
| Click flow zoom +/- | Scale the flow canvas |
| Type in terminal input | Execute CLI commands |
| Click inspector tab | Switch between Overview/Request/Response/Matched Rule |

---

## Implementation Notes

1. **Feed is primary**: The request feed should always be the largest panel in the default layout (~60% width). This is a monitoring tool first.

2. **Localhost URL prominence**: The copyable URL pill in the titlebar is a critical UX element. Developers need to quickly grab this URL to configure their application to point at the simulation server.

3. **Direction visualization**: In the inspector, always show WHERE the request came from and WHERE it went. "Your app → Mock server" or "Your app → Proxy → api.stripe.com". This helps developers understand the flow.

4. **Proxy modes are visible**: The sidebar must show the current mode for each proxy endpoint (live/recording/replay). These are not hidden settings — they're operational state the developer needs to see at a glance.

5. **The flow visualizer is opt-in**: Don't show it by default. It appears when explicitly requested and disappears cleanly, restoring the previous layout.

6. **Tiling is flex-based**: Don't use absolute positioning for the tiling WM. Use nested flexbox with CSS custom properties for dynamic flex values. This keeps the layout responsive and avoids complex position math.

7. **Minimum tile size**: Enforce 80px minimum in both directions during resize to prevent tiles from collapsing to zero.

8. **Color semantics are consistent**: GET is always green, POST is always blue/accent, PUT is always yellow, DELETE is always red, webhooks are always purple, proxy-related things are always teal. These colors appear in method badges, feed rows, flow nodes, and sidebar indicators.
