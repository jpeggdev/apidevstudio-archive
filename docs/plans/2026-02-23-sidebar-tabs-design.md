# Sidebar Tabs Design

## Summary

Replace the collapsible accordion-style endpoint grouping in the sidebar with pill/segment tabs (Mock | Proxy | Webhook) at the top, followed by search input and a filtered endpoint list.

## Layout (top to bottom)

1. Pill/segment tabs: `[ Mock | Proxy | Webhook ]` -- full width, using existing `Tabs`/`TabsList`/`TabsTrigger` with default variant
2. Search input + "+" create button (unchanged)
3. Endpoint list for active tab, with folder sub-grouping preserved

## Component Changes

### EndpointSidebar

- Wrap content in `Tabs` component
- Three `TabsTrigger`s at the top with counts: "Mock (3)"
- Search and list shared across all tabs (not duplicated per `TabsContent`)
- Active tab filters the displayed endpoints
- Default tab: "mock"

### EndpointGroup

- Remove collapsible type header (chevron + type label) -- tab handles type selection
- Keep folder sub-grouping logic (group by `folder_path`, sort root first)
- Becomes a flat folder-grouped list renderer

### Empty State

- When active tab has no endpoints: centered muted text ("No mock endpoints") + create button

### State

- Active tab as local state in `EndpointSidebar` (no store needed)

## Files Touched

- `src/features/endpoints/EndpointSidebar.tsx` -- add Tabs, restructure layout
- `src/features/endpoints/EndpointGroup.tsx` -- remove type header, keep folder grouping
- `src/app/Sidebar.tsx` -- remove the "ENDPOINTS" header text (tabs replace it)
