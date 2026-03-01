# Proxy Config Inspector Panel

## Overview

Rewrite `ProxyConfigPanel` as the full inspector content for proxy endpoints. When a proxy endpoint is selected, `EndpointConfig` renders `ProxyConfigPanel` directly instead of its tabbed layout. Single scrollable panel (no sub-tabs needed -- ProxyConfig is a flat form with no sub-arrays).

## Routing

`EndpointConfig` checks `endpoint.endpoint_type`:
- `'mock'` -> header + `MockConfigPanel` (already implemented)
- `'proxy'` -> header + `ProxyConfigPanel`
- `'webhook'` -> existing tabbed inspector (Overview, Request, Response, Matched Rule)

## Panel Layout

Single scrollable form with grouped sections:

### Target & Mode
- Target URL input
- Mode select (live / mock)
- Timeout input (ms)

### Authentication
- Auth type select (none / bearer / basic / api_key)
- Conditional fields per auth type:
  - Bearer: token input (password type)
  - Basic: username + password inputs
  - API Key: header name + token inputs

### Request Options
- Change origin toggle (shadcn Switch)
- Preserve host header toggle (shadcn Switch) -- NEW, currently missing
- Follow redirects toggle (shadcn Switch)
- Max redirects input (shown when follow redirects is on) -- NEW, currently missing

### Path Rewrite
- Optional path rewrite input

### Mock Replay (conditional -- shown only when mode is 'mock')
- Mock selection strategy select (most_recent / random / sequential / match_field)
- Mock match fields (when selection is match_field)

## Changes from Current

- Replace custom `ToggleRow` component with shadcn `Switch` + `Label`
- Add `preserve_host_header` toggle
- Add `max_redirects` input (conditional on `follow_redirects`)
- `update` uses `useCallback` with functional `setLocal`
- Same debounced auto-save pattern (1s timer)
- Remove `ToggleRow` helper function

## Data Flow

Same pattern as MockConfigPanel: `useState` copy of `ProxyConfig`, debounced save via `updateEndpoint`, resets on `endpoint.id`/`endpoint.config` change.

## Types

Uses existing types from `src/shared/types/endpoint.ts`:
- `ProxyConfig` (target_url, change_origin, preserve_host_header, follow_redirects, max_redirects, timeout, record_responses, auth, mode, mock_selection, mock_match, path_rewrite)
- `ProxyAuth` (discriminated union: bearer | basic | api_key)
- `ProxyMode` ('live' | 'mock')
- `MockSelection` ('most_recent' | 'random' | 'sequential' | 'match_field')

## Files Changed

- `src/features/endpoints/ProxyConfigPanel.tsx` -- rewrite with Switch, add missing fields
- `src/features/endpoints/EndpointConfig.tsx` -- route proxy endpoints to ProxyConfigPanel
