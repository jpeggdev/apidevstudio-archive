# Phase 3: Endpoints -- Design

Date: 2026-02-20

## Summary

Phase 3 adds the endpoint management UI to the frontend. The backend (types, models, DB, IPC commands) already exists. This phase builds: a Zustand store, sidebar with grouped endpoint list, type-specific config panels in the Inspector, a create dialog, and Monaco editor for response bodies.

## Decisions

- **Architecture:** Type-discriminated components with shared store. One `endpointStore` for CRUD/selection. Three separate config panel components (`MockConfigPanel`, `ProxyConfigPanel`, `WebhookConfigPanel`) rendered in the Inspector based on `endpoint_type`.
- **Sidebar grouping:** Top-level groups by endpoint type (Mock, Proxy, Webhook), then folder subgroups within each type.
- **Config location:** Inspector panel renders the selected endpoint's config form.
- **Body editor:** Monaco editor (`@monaco-editor/react`) for mock response bodies and webhook response bodies.
- **Create flow:** Modal dialog (shadcn Dialog) with type selector, name, path, method, and optional folder.
- **Save behavior:** Debounced auto-save (1s) with dirty indicator and manual save button.

## Endpoint Store

File: `src/shared/stores/endpointStore.ts`

### State

- `endpoints: Endpoint[]` -- all endpoints for the active project
- `selectedEndpointId: string | null`
- `search: string` -- filter text
- `loading: boolean`

### Actions

- `loadEndpoints(projectId)` -- calls `get_endpoints` IPC
- `createEndpoint(data)` -- calls `create_endpoint` IPC, adds to list, selects it
- `updateEndpoint(id, data)` -- calls `update_endpoint` IPC, updates in list
- `deleteEndpoint(id)` -- calls `delete_endpoint` IPC, removes, clears selection if deleted
- `toggleEnabled(id)` -- flips `enabled` flag via `update_endpoint` IPC
- `selectEndpoint(id | null)` -- sets selected endpoint
- `setSearch(search)` -- sets filter text

### Derived (computed in components)

- Filtered endpoints (by search text matching name/path)
- Grouped endpoints (by type, then folder_path)
- Selected endpoint (lookup by selectedEndpointId)

Subscribes to `projectStore.activeProjectId` -- reloads on project change.

## Endpoint Sidebar

File: `src/features/endpoints/EndpointSidebar.tsx`

Renders inside `Sidebar.tsx` when `activeSection === 'endpoints'`.

Layout (top to bottom):
1. Search input -- filters by name/path
2. Add button -- opens Create Endpoint dialog
3. Three collapsible type sections (Mock, Proxy, Webhook)
   - Within each: endpoints grouped by `folder_path`
   - Each item: method badge (colored), name, enabled toggle
   - Click selects endpoint (shows config in Inspector)
   - Right-click context menu: Edit, Duplicate, Delete

Method badge colors: GET=green, POST=blue, PUT=yellow, DELETE=red.

Sub-components:
- `EndpointGroup` -- collapsible section for a type
- `EndpointItem` -- single endpoint row

## Inspector Config Panels

Wrapper: `src/features/endpoints/EndpointConfig.tsx` -- reads selected endpoint, renders the right panel.

### MockConfigPanel

Fields: response type selector, status code, headers editor, Monaco body editor (JSON/Handlebars), delay, variations list, callbacks list, strict templates toggle.

### ProxyConfigPanel

Fields: target URL, auth type selector (Bearer/Basic/ApiKey with type-specific fields), mode toggle (live/mock), recording toggle, path rewrite, redirect settings, timeout.

### WebhookConfigPanel

Fields: forward URL, forward headers toggle, auto-respond toggle, response body editor (Monaco).

### Shared Sub-components

- `HeadersEditor` -- key-value list for HTTP headers
- `MonacoBodyEditor` -- Monaco editor configured for JSON
- `EndpointHeader` -- top bar with name, method, path, save/revert

## Create Endpoint Dialog

File: `src/features/endpoints/CreateEndpointDialog.tsx`

Fields: type selector (three cards), name, path (with `/` prefix), method dropdown, optional folder path.

Submits with sensible default configs per type, then auto-selects the new endpoint.

## Wiring

- `Sidebar.tsx`: route `activeSection === 'endpoints'` to `EndpointSidebar`
- `MainPanels.tsx`: Inspector panel renders `EndpointConfig` when endpoint selected
- `endpointStore` subscribes to `projectStore` for project change reloads

## New Dependencies

- `@monaco-editor/react` -- React wrapper for Monaco editor

## New shadcn Components

- `select`, `switch`, `collapsible`, `label`

## File Structure

```
src/features/endpoints/
  EndpointSidebar.tsx
  EndpointGroup.tsx
  EndpointItem.tsx
  EndpointConfig.tsx
  MockConfigPanel.tsx
  ProxyConfigPanel.tsx
  WebhookConfigPanel.tsx
  HeadersEditor.tsx
  MonacoBodyEditor.tsx
  CreateEndpointDialog.tsx
src/shared/stores/endpointStore.ts
```

## Testing

- `endpointStore.test.ts` -- CRUD, selection, search filtering, project change reload, toggleEnabled
- Component tests deferred to later phases
