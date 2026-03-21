# Flow Visualizer — Design Plan

**Status:** Not started  
**Priority:** Future (after current feature wiring pass)  
**Inspiration:** Unreal Engine Blueprints

## Core Concept

Visual node-based flow editor with drag-and-drop, connection lines between nodes, and a canvas that feels like Blueprints.

## UX Design

### Canvas
- Drag/drop nodes, pan/zoom
- Bezier connection lines between node output → input ports
- Drag from output port to input port to create connections
- Grid background (subtle)

### Node Types
- **Trigger** — entry point (HTTP request match, schedule, etc.)
- **Action** — do something (transform, delay, call endpoint, etc.)
- **Response** — terminal node, sends response
- **Branch/Conditional** — routes based on conditions (auto-promoted, see below)

### Context Menu (Right-click)
- **On canvas:** "New Node" (submenu with node types)
- **On node:** "Edit Node", "Delete Node", "Duplicate Node"

### Inspector Integration
- "Edit Node" from context menu opens node properties in the right-side inspector panel
- Edit properties, add/remove variations

### Smart Node Promotion/Demotion
- Adding a second variation to a regular node → auto-promotes to conditional/branch node
- Removing all but one variation from a conditional node → auto-demotes back to regular node
- UI reflects the underlying data; no manual "convert to branch" step

### Connections
- Freeform — any node can connect to any other node
- This allows simulating early flow termination when conditions are incorrect
- Connection validation may be added later if needed

## Tech
- `@xyflow/react` (already in dependencies)
- Flow data stored as serialized JSON (nodes + edges)
- Backend has: CRUD, activate/deactivate, trigger, getRuns, getProjectRuns, clearProjectRuns

## Open Questions
- Exact backend flow data model shape (need to inspect Rust types)
- Node property schemas per type
- Whether to support copy/paste of node groups
- Undo/redo support
