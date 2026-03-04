# Tunnel Management Panel Design

## Summary

Upgrade the tunnel navigation item and panel to a full main view with provider selection, cloudflared auto-download, and sidebar icon status coloring.

## Providers

- **Cloudflared** -- recommended, free, no account needed. App downloads the binary if not present.
- **Ngrok** -- bring-your-own. User must have it installed and on PATH. No auto-download.
- Localtunnel is dropped from the UI (backend type retained for compatibility).

## Navigation Icon Status

The tunnel icon in the sidebar gets a dynamic color based on `tunnelStore.isRunning`:

- Idle: default `text-text-2`
- Running: `text-amber-400` (bright yellow/orange)

Applied in both `CollapsedRailButton` and `ExpandedNavItem` by special-casing the tunnel item to read from the tunnel store.

## Main Panel Routing

`MainPanels.tsx` adds `activeSection === 'tunnel'` -> `<TunnelMainView />`.

## Idle State (no tunnel running)

Single column, vertically centered, max-width constrained.

### Cloudflared Section

- Title: "Cloudflared" with "(Recommended)" badge
- Description: "Free, no account needed. We'll download it for you."
- Sub-states:
  - Not downloaded: "Download & Start" button (downloads then starts)
  - Downloading: progress indicator, button disabled
  - Downloaded/detected: "Start Tunnel" button

### Divider

Horizontal line with "or" centered.

### Ngrok Section

- Title: "Ngrok"
- Description: "Use your existing ngrok installation"
- Sub-states:
  - Not detected: muted text "Not detected -- install ngrok and ensure it's on your PATH"
  - Detected: "Start Tunnel" button

## Running State

Centered card (same max-width) showing:

- Provider badge + green "Running" indicator
- Public URL in monospace box with Copy and Open-in-browser buttons
- Port number and relative uptime
- Red "Stop Tunnel" button

## Store Changes

- Add `cloudflaredDownloaded: boolean` to tunnel store state
- Add `checkCloudflaredDownloaded()` action (calls `isCloudflaredDownloaded` IPC)
- Add `downloadCloudflared()` action with downloading state
- Filter `localtunnel` from `availableProviders` in UI (keep type for backend)

## Files Affected

- `src/app/Sidebar.tsx` -- tunnel icon color override
- `src/app/MainPanels.tsx` -- route tunnel section to TunnelMainView
- `src/features/tunnel/tunnel-main-view.tsx` -- new main view component (replaces TunnelPanel usage)
- `src/shared/stores/tunnelStore.ts` -- add cloudflared download state/actions
