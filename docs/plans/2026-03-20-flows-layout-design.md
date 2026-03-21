# Flows Page Layout Design

## Summary

Add a flow editor panel to the Flows page. When the Flows section is active, the layout changes from a 2-panel vertical split to a 3-panel vertical split: top row (flow list + node inspector), flow editor canvas, and terminal.

## Layout

When `activeSection === 'flows'`:

```
ResizablePanelGroup (vertical)
├── Panel (20%, min 10%) — TopRow
│   ├── Panel (55%) — FlowListView (main)
│   └── Panel (45%) — FlowNodeInspector (inspector)
├── ResizableHandle
├── Panel (50%, min 15%) — FlowEditor canvas
├── ResizableHandle
└── Panel (30%, min 10%) — Terminal
```

When any other section is active, the layout remains the current 2-panel split (top row + terminal). The flow panel uses the existing `flow` PanelId from the UI store for minimize/restore.

## Approach

Conditional panel injection in MainPanels (Approach A). When `activeSection === 'flows'`, the vertical `ResizablePanelGroup` renders 3 panels instead of 2. Other sections are unaffected.

## Components

### FlowListView (new)
- Renders in main panel when `activeSection === 'flows'`
- List of flows for the active project
- Search/filter input
- Create flow button
- Each item shows name, enabled status, node count
- Clicking a flow calls `flowStore.setActive(id)`

### FlowNodeInspector (new)
- Renders in inspector panel when `activeSection === 'flows'`
- No node selected: shows flow-level info (name, description, enabled toggle)
- Node selected: shows node config form based on `node_type` (trigger, response, branch, action)
- Selection state from `flowStore.selectedNodeId`

### FlowEditor (existing)
- Already built with @xyflow/react, toolbar, all 4 node types
- Renders in the new middle panel slot
- No changes needed to the component itself

## Data Flow

```
FlowListView (click flow)
  → flowStore.setActive(id)
    → FlowEditor canvas renders nodes/edges

FlowEditor canvas (click node)
  → flowStore.setSelectedNode(nodeId)
    → FlowNodeInspector shows node config form

FlowNodeInspector (edit config)
  → flowStore.updateNode(nodeId, config)
    → FlowEditor canvas re-renders updated node
```

`selectedNodeId` lives in `flowStore`. Resets to null when switching flows or leaving the flows section.
