# Settings Page Design

## Overview

Add a settings navigation page that replaces the main+inspector layout with a full-width scrollable settings view. When "Settings" is selected in the sidebar, the inspector panel is not rendered at all -- the settings page takes the full content area.

## Layout

When `activeSection === 'settings'`, `MainPanels` renders `SettingsPanel` full-width in place of the normal main+inspector split. The header bar (UrlPill + ServerStatus) and terminal panel are unaffected.

The settings page is a single scrollable container with grouped sections. Each section has a title header and contains setting rows. Each row shows:

- Label (left) -- the setting name
- Description (below label, muted) -- what the setting does
- Control (right-aligned) -- Switch for booleans, Select for enums, Input for numbers/text

## Section Groups

### Appearance

| Setting | Control | Description |
|-|-|-|
| Theme | Select (Dark/Light/System) | Choose the application color theme |
| Animations | Switch | Enable UI transition animations |
| Scrollbar visibility | Switch | Always show scrollbars instead of auto-hiding |

### General

| Setting | Control | Description |
|-|-|-|
| Confirm before delete | Switch | Show a confirmation dialog before deleting items |
| Close to tray | Switch | Minimize to system tray instead of quitting |
| Minimize on start | Switch | Start the app minimized to system tray |
| Start on boot | Switch | Launch automatically when you log in |

### Server

| Setting | Control | Description |
|-|-|-|
| Default port | Number input | Default port for new projects (1-65535) |

### Updates

| Setting | Control | Description |
|-|-|-|
| Check on launch | Switch | Check for updates when the app starts |
| Auto-download | Switch | Download updates automatically in the background |
| Auto-install | Switch | Install updates automatically when downloaded |

### MCP Server

| Setting | Control | Description |
|-|-|-|
| Port | Number input | Port for the MCP server (1-65535) |
| Auto-start | Switch | Start MCP server when the app launches |
| Logging mode | Select (Off/Rolling/Persist) | How MCP server logs are handled |

### License

| Setting | Control | Description |
|-|-|-|
| Status | Read-only badge | Free or Pro |
| License key | Text input + activate button | Enter and activate a license key |
| Email | Read-only text | Email associated with the license |

### Developer

| Setting | Control | Description |
|-|-|-|
| Developer mode | Switch | Enable developer tools and debug features |
| Error reporting | Switch | Send anonymous crash reports to help improve the app |

## Components

Reuse and enhance the existing `SettingsGroup` and `SettingsRow` patterns from `SettingsPanel.tsx`:

- `SettingsRow` gains an optional `description` prop for the muted description text
- Use shadcn `Switch` instead of raw checkboxes
- Use shadcn `Select` instead of raw `<select>`
- Use shadcn `Input` for number/text fields

## Files Changed

1. `src/app/MainPanels.tsx` -- Add settings conditional before TopRow; when settings is active, render SettingsPanel full-width (no inspector, no PanelWrapper)
2. `src/features/settings/SettingsPanel.tsx` -- Rebuild with all settings, descriptions, and shadcn controls
