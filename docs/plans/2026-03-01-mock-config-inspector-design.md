# Mock Config Inspector Panel

## Overview

Rebuild `MockConfigPanel` as the full inspector content for mock endpoints. When a mock endpoint is selected, `EndpointConfig` renders `MockConfigPanel` directly instead of its own tabbed layout. The header (method badge, path, routing bar) remains in `EndpointConfig`.

## Architecture

### Routing

`EndpointConfig` checks `endpoint.endpoint_type`:
- `'mock'` -> render header + `MockConfigPanel`
- `'proxy'` / `'webhook'` -> existing tabbed inspector (Overview, Request, Response, Matched Rule)

### Sub-tabs

`MockConfigPanel` uses shadcn `<Tabs>` with 3 tabs:

| Tab | Content |
|-|-|
| Config | Response type, status code, delay, strict templates, headers, body |
| Variations | List + inline CRUD for `ResponseVariation[]` |
| Callbacks | List + inline CRUD for `Callback[]` (base-level) |

## Config Tab

Same as current MockConfigPanel form, without variation/callback badge counts. Fields:
- Response type select (static/sequential/random/conditional)
- Status code input (100-599)
- Delay input (ms, optional)
- Strict templates toggle
- Headers editor (existing `HeadersEditor` component)
- Response body (existing `MonacoBodyEditor` component)

## Variations Tab

### List view
Each variation as a compact row:
- Status code badge
- Weight or condition summary (depending on response type)
- Truncated body preview
- Delete button

Add button at top.

### Edit view
Clicking a variation expands it inline:
- Status code input
- Headers editor
- Body editor (Monaco)
- Delay input
- Weight input (for random response type)
- Condition input (for conditional response type)
- Variation-level callbacks sub-list (compact, same pattern)

### Defaults for new variation
- status_code: 200
- headers: {}
- body: ''
- delay: null
- weight: null
- condition: null
- callbacks: []

## Callbacks Tab

### List view
Each callback as a compact row:
- Method badge + URL (truncated)
- Delay value
- Delete button

Add button at top.

### Edit view
Clicking a callback expands it inline:
- Delay (ms) input
- URL input
- Method select (GET/POST/PUT/PATCH/DELETE)
- Headers editor
- Body editor (Monaco)

### Defaults for new callback
- delay_ms: 0
- url: ''
- method: 'GET'
- headers: {}
- body: ''

## Data Flow

All three tabs share the same local state (`useState` copy of `MockConfig`). The existing debounced auto-save pattern (1s timer) applies across tabs.

- Edits from any tab call `update(patch)` which merges into local state and triggers debounced save
- Variations/callbacks mutated by replacing the array entry by index
- When `endpoint.id` or `endpoint.config` changes externally, local state resets

## Types

Uses existing types from `src/shared/types/endpoint.ts`:
- `MockConfig` (base config with variations[] and callbacks[])
- `ResponseVariation` (id, status_code, headers, body, delay, weight, condition, callbacks)
- `Callback` (delay_ms, url, method, headers, body)

## Files Changed

- `src/features/endpoints/MockConfigPanel.tsx` -- rewrite with sub-tabs
- `src/features/endpoints/EndpointConfig.tsx` -- route mock endpoints to MockConfigPanel
- New: `src/features/endpoints/tabs/VariationsTab.tsx`
- New: `src/features/endpoints/tabs/CallbacksTab.tsx`
