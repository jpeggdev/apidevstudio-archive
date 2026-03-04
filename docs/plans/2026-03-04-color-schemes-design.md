# Color Schemes Design

Add user-selectable color schemes for dark and light themes, adaptive time-of-day tint shifting, battery-aware dimming, and custom theme import (native + VS Code format).

## Data Model

New fields on `AppSettings` (Rust + TS):

```
dark_color_scheme: String     // "nord" | "deep-navy" | "prismic-teal" | "charcoal-lime" | "deep-ocean-mint" | "twilight-purple" | "custom:<id>"
light_color_scheme: String    // "warm-sand" | "cool-grey" | "terracotta-olive" | "cool-blue" | "custom:<id>"
adaptive_time_enabled: bool   // time-of-day tint shifting
adaptive_battery_enabled: bool // battery-aware dimming
```

Custom imported themes stored as JSON files in the Tauri app data `themes/` directory. Settings struct stores only the scheme ID string.

## Built-in Schemes

### Dark (6)

| ID | Name | Base | Accent |
|-|-|-|-|
| nord | Nord | #2E3440 | #88C0D0 |
| deep-navy | Deep Navy | #0d1117 | #58a6ff |
| prismic-teal | Prismic Teal | #0f1419 | #2dd4bf |
| charcoal-lime | Charcoal Lime | #111116 | #a3e635 |
| deep-ocean-mint | Deep Ocean Mint | #0c1222 | #6ee7b7 |
| twilight-purple | Twilight Purple | #1a1625 | #c4b5fd |

### Light (4)

| ID | Name | Base | Accent |
|-|-|-|-|
| warm-sand | Warm Sand | #faf9f7 | #6b5b4e |
| cool-grey | Cool Grey | #f8f8fa | #5c6370 |
| terracotta-olive | Terracotta & Olive | #faf8f5 | #b85c3c |
| cool-blue | Cool Blue | #f5f7fa | #4a8fe7 |

## CSS Architecture

Hybrid approach: static schemes in CSS, adaptive features in JS.

### Selector strategy

Compound attribute selectors with Nord as fallback:

```css
[data-theme="dark"] { /* Nord defaults */ }
[data-theme="dark"][data-scheme="prismic-teal"] { /* overrides */ }
```

### File structure

```
src/styles/
  themes.css                    → base dark/light (Nord, unchanged)
  schemes/
    dark-nord.css               → noop (matches base)
    dark-deep-navy.css
    dark-prismic-teal.css
    dark-charcoal-lime.css
    dark-deep-ocean-mint.css
    dark-twilight-purple.css
    light-warm-sand.css
    light-cool-grey.css
    light-terracotta-olive.css
    light-cool-blue.css
```

Custom imported themes: injected as `<style>` tag with `[data-theme][data-scheme="custom-<id>"]` selector.

## Adaptive Features

### Time-of-day tint shifting

- JS interval every 15 minutes calculates warmth factor from time
- Applies CSS `filter` on `<html>`: subtle `sepia()` + `hue-rotate()`
- Morning: neutral. Afternoon: neutral. Evening: slight warm. Night: warm tint
- Max ~5% sepia, ~3deg hue shift
- Isolated in `useAdaptiveTheme()` hook

### Battery-aware dimming

- Uses Battery Status API (`navigator.getBattery()`)
- On battery (not charging): `filter: brightness(0.85)`
- Listens to `chargingchange` for real-time toggle
- Hidden in settings if API unavailable
- Combines with time filter via CSS filter chain

## Settings UI

Added to Appearance group after Theme selector:

```
Appearance
├── Theme                [Dark ▾]         ← existing
├── Dark color scheme    [Nord ▾]         ← NEW
├── Light color scheme   [Warm Sand ▾]    ← NEW
├── Import theme...      [Browse...]      ← NEW
├── Adaptive time        [✓]              ← NEW
├── Battery saver        [✓]              ← NEW
├── Animations           [✓]              ← existing
├── Scrollbar visibility [✓]              ← existing
```

Scheme selects show built-in + imported custom schemes. Changing applies instantly. Both selects always functional regardless of active mode.

## Theme Import

### Native format

```json
{
  "name": "My Custom Dark",
  "type": "dark",
  "colors": {
    "bg-inset": "#0d1117",
    "bg-base": "#161b22",
    "bg-surface": "#21262d",
    "bg-raised": "#30363d",
    "bg-hover": "#3a414a",
    "border": "#30363d",
    "border-active": "#58a6ff",
    "text-0": "#f0f6fc",
    "text-1": "#c9d1d9",
    "text-2": "#8b949e",
    "text-3": "#6e7681",
    "accent": "#58a6ff",
    "green": "#3fb950",
    "red": "#f85149",
    "yellow": "#d29922",
    "purple": "#bc8cff",
    "teal": "#39d2c0"
  }
}
```

### VS Code adapter

Maps workbench colors to our variables:

| VS Code key | Our variable |
|-|-|
| editor.background | bg-base |
| sideBar.background | bg-inset |
| editorWidget.background | bg-surface |
| dropdown.background | bg-raised |
| list.hoverBackground | bg-hover |
| panel.border | border |
| focusBorder | border-active |
| editor.foreground | text-0 |
| foreground | text-1 |
| descriptionForeground | text-2 |
| disabledForeground | text-3 |
| button.background | accent |
| terminal.ansiGreen | green |
| terminal.ansiRed | red |
| terminal.ansiYellow | yellow |
| terminal.ansiMagenta | purple |
| terminal.ansiCyan | teal |

Auto-detects dark/light from background luminance. Generates soft variants programmatically. Falls back to closest built-in for unmapped variables.

## Files

### Create

| File | Purpose |
|-|-|
| `src/styles/schemes/*.css` (10) | Built-in scheme overrides |
| `src/shared/hooks/useAdaptiveTheme.ts` | Time tint + battery dim |
| `src/shared/lib/vscode-theme-adapter.ts` | VS Code converter |
| `src/shared/lib/theme-import.ts` | Validation + file management |

### Modify

| File | Change |
|-|-|
| `src-tauri/` (Rust) | Add 4 fields to AppSettings + UpdateSettingsData |
| `src/shared/types/settings.ts` | Add matching TS fields |
| `src/services/tauri/settings.ts` | Add fields to UpdateSettingsData |
| `src/shared/stores/settingsStore.ts` | Add setColorScheme(), update applyTheme() |
| `src/features/settings/SettingsPanel.tsx` | Add 2 selects, import button, 2 checkboxes |
| `src/app/useAppInit.ts` | Hook useAdaptiveTheme(), apply scheme on load |
