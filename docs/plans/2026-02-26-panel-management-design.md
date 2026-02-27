# Panel Management + Layout Redesign

## Overview

Redesign the app layout to merge the activity rail into the sidebar and add panel controls (minimize/maximize/detach) to all panels. The terminal moves to span full width at the bottom.

## Layout

```
[ Sidebar ] | [ Main View ] | [ Inspector ]
            | [      Terminal (full width) ]
```

### Sidebar

Replaces the current ActivityRail + ContentSidebar with a single component.

**Expanded state (w-[220px]):**
- Project dropdown at top
- Collapsible accordion sections:
  - Endpoints (sub-items: Mock, Proxy, Webhooks)
  - Flows
  - Environment Variables
  - Import / Export
  - (spacer)
  - Tunnel
  - Settings
  - License
- Each section has an icon + label + chevron

**Collapsed state (w-12, icon-only rail):**
- Icons only, vertically stacked (same icons as expanded state)
- Clicking an icon expands the sidebar and selects that section
- Tooltip on hover showing section name

### Main View

Swaps content based on selected sidebar section:
- Endpoints: endpoint list with search/filter (default view)
- Flows: flow editor
- Environments: environment editor
- Settings: settings page
- etc.

### Inspector

Right panel. Shows detail for whatever is selected in the main view.

### Terminal

Spans full width below main view + inspector. Horizontal resize handle above it.

## Panel Controls

### Panel IDs

```typescript
type PanelId = 'main' | 'inspector' | 'terminal' | 'flow'
```

### Panel State

```typescript
type PanelMode = 'normal' | 'minimized' | 'maximized' | 'detached'

interface PanelState {
  mode: PanelMode
  detachedRect?: { x: number; y: number; width: number; height: number }
}
```

State lives in `uiStore` as `Record<PanelId, PanelState>`.

### Actions

- `minimizePanel(id)` -- collapse to icon/tab at bottom edge
- `maximizePanel(id)` -- fill content area, auto-restore any other maximized panel
- `detachPanel(id)` -- float as draggable/resizable overlay
- `restorePanel(id)` -- return to normal mode
- `toggleMaximize(id)` -- maximize if normal, restore if maximized
- `updateDetachedRect(id, rect)` -- persist position/size on drag/resize end

**Constraint:** Only one panel can be maximized at a time.

### PanelWrapper Component

Wraps every panel, providing a standardized header:

```tsx
<PanelWrapper id="inspector" title="Inspector" actions={<InspectorActions />}>
  <InspectorPanel />
</PanelWrapper>
```

**Header layout:**
- Left: title (10px uppercase tracking-widest text-text-2)
- Center: optional `actions` slot (panel-specific buttons like Terminal copy/clear)
- Right: panel control icon buttons (16px, same style as Terminal actions)
  - `Minus` -- minimize
  - `Maximize2` / `Minimize2` -- toggle maximize
  - `ExternalLink` -- detach (changes to re-dock icon when detached)

### Minimize Behavior

- Panel collapses to an icon/tab at the bottom edge of the content area
- Tab shows panel icon + name
- Click tab to restore to normal
- Adjacent panels expand to fill the vacated space
- Tabs bar only visible when >= 1 panel is minimized

### Maximize Behavior

- Panel fills the entire content area (excluding sidebar)
- Other panels are hidden (not minimized -- they restore when maximize is toggled off)
- Click maximize again to restore previous layout
- Only one panel maximized at a time

### Detach Behavior

- Panel lifts out as a draggable/resizable overlay within the content area
- Uses `react-rnd` (~8kb) for drag + resize
- Default size: 50% of content area, centered
- Minimum size: 300x200
- z-order: clicking brings to front
- Header gains a drag handle and re-dock button
- Adjacent panels expand to fill the vacated space

### Persistence

Panel modes and detached rects persist to localStorage alongside existing resizable panel sizes.

## Files Affected

| Area | Changes |
|-|-|
| `src/app/ActivityRail.tsx` | Remove (merge into sidebar) |
| `src/app/ContentSidebar.tsx` | Rewrite as unified sidebar with accordion nav + collapsed icon rail |
| `src/app/AppShell.tsx` | Remove ActivityRail, update layout |
| `src/app/MainPanels.tsx` | New layout (vertical: top row horizontal + terminal bottom), panel state rendering |
| `src/shared/stores/uiStore.ts` | Add panel state, remove `sidebarCollapsed` toggle (replace with sidebar width state) |
| `src/shared/components/PanelWrapper.tsx` | New -- shared panel header + controls |
| `src/features/inspector/InspectorPanel.tsx` | Remove internal header (PanelWrapper provides it) |
| `src/features/terminal/TerminalPanel.tsx` | Adapt header to work with PanelWrapper |
| `src/features/feed/RequestFeed.tsx` | Wrapped in PanelWrapper by MainPanels |

## New Dependency

- `react-rnd` -- draggable + resizable container for detached panels

## Out of Scope

- Flow visualizer panel (future -- adding `'flow'` to PanelId is forward-compatible)
- Keyboard shortcuts for panel controls
- Panel drag-and-drop reordering
