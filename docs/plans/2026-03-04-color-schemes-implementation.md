# Color Schemes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use jpegg:build to implement this plan task-by-task.

**Goal:** Add user-selectable color schemes (6 dark, 4 light), custom theme import (native + VS Code), adaptive time-of-day tint shifting, and battery-aware dimming.

**Architecture:** Hybrid CSS/JS. Static schemes are CSS variable blocks under compound `[data-theme][data-scheme]` selectors. Adaptive features (time tint, battery dim) are a JS hook applying CSS filters. Custom themes injected as `<style>` tags. Settings persisted in Rust backend via 4 new fields on AppSettings.

**Tech Stack:** Tailwind CSS 4, Zustand 5, Tauri 2.10 (Rust backend + IPC), shadcn/ui Select/Switch, Battery Status API.

---

## Task 1: Rust Backend -- Add Color Scheme Fields

**Files:**
- Modify: `crates/core/src/models/settings.rs` (AppSettings, Default, UpdateSettingsData)
- Modify: `crates/core/src/db/schema.rs` (migration)
- Modify: `crates/core/src/db/settings.rs` (get_settings, update_settings)

### AppSettings struct -- add after `animations_enabled` (line 11):

```rust
    // Color scheme settings
    pub dark_color_scheme: String,
    pub light_color_scheme: String,
    pub adaptive_time_enabled: bool,
    pub adaptive_battery_enabled: bool,
```

### Default impl -- add after `animations_enabled: true,` (line 42):

```rust
            dark_color_scheme: "nord".to_string(),
            light_color_scheme: "warm-sand".to_string(),
            adaptive_time_enabled: false,
            adaptive_battery_enabled: false,
```

### UpdateSettingsData -- add after `animations_enabled` (line 74):

```rust
    pub dark_color_scheme: Option<String>,
    pub light_color_scheme: Option<String>,
    pub adaptive_time_enabled: Option<bool>,
    pub adaptive_battery_enabled: Option<bool>,
```

### DB migration -- add before `Ok(())` in `migrate_schema`:

```rust
    let dark_scheme_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='dark_color_scheme'",
        [], |row| row.get(0),
    );
    if let Ok(count) = dark_scheme_exists {
        if count == 0 {
            conn.execute("ALTER TABLE app_settings ADD COLUMN dark_color_scheme TEXT DEFAULT 'nord'", [])?;
            conn.execute("ALTER TABLE app_settings ADD COLUMN light_color_scheme TEXT DEFAULT 'warm-sand'", [])?;
            conn.execute("ALTER TABLE app_settings ADD COLUMN adaptive_time_enabled INTEGER DEFAULT 0", [])?;
            conn.execute("ALTER TABLE app_settings ADD COLUMN adaptive_battery_enabled INTEGER DEFAULT 0", [])?;
        }
    }
```

### get_settings SELECT -- add columns after error_reporting_enabled:

```sql
COALESCE(dark_color_scheme, 'nord'), COALESCE(light_color_scheme, 'warm-sand'),
COALESCE(adaptive_time_enabled, 0), COALESCE(adaptive_battery_enabled, 0)
```

Row reads (indices 21-24):

```rust
let dark_color_scheme: String = row.get(21)?;
let light_color_scheme: String = row.get(22)?;
let adaptive_time_enabled: i32 = row.get(23)?;
let adaptive_battery_enabled: i32 = row.get(24)?;
```

Constructor fields:

```rust
dark_color_scheme,
light_color_scheme,
adaptive_time_enabled: adaptive_time_enabled != 0,
adaptive_battery_enabled: adaptive_battery_enabled != 0,
```

### update_settings -- add before `drop(conn);`:

```rust
if let Some(dark_color_scheme) = &data.dark_color_scheme {
    conn.execute("UPDATE app_settings SET dark_color_scheme = ?1, updated_at = ?2 WHERE id = 1",
        params![dark_color_scheme, &updated_at])?;
}
if let Some(light_color_scheme) = &data.light_color_scheme {
    conn.execute("UPDATE app_settings SET light_color_scheme = ?1, updated_at = ?2 WHERE id = 1",
        params![light_color_scheme, &updated_at])?;
}
if let Some(adaptive_time_enabled) = data.adaptive_time_enabled {
    conn.execute("UPDATE app_settings SET adaptive_time_enabled = ?1, updated_at = ?2 WHERE id = 1",
        params![adaptive_time_enabled as i32, &updated_at])?;
}
if let Some(adaptive_battery_enabled) = data.adaptive_battery_enabled {
    conn.execute("UPDATE app_settings SET adaptive_battery_enabled = ?1, updated_at = ?2 WHERE id = 1",
        params![adaptive_battery_enabled as i32, &updated_at])?;
}
```

**Verify:** `cd src-tauri && cargo check`

**Commit:** `git commit -m "feat(settings): add color scheme fields to Rust backend"`

---

## Task 2: TypeScript Types and IPC Bridge

**Files:**
- Modify: `src/shared/types/settings.ts`
- Modify: `src/services/tauri/settings.ts`
- Modify: `src/features/settings/__tests__/SettingsPanel.test.tsx`

### Types -- add after line 2:

```ts
export type DarkColorScheme = 'nord' | 'deep-navy' | 'prismic-teal' | 'charcoal-lime' | 'deep-ocean-mint' | 'twilight-purple';
export type LightColorScheme = 'warm-sand' | 'cool-grey' | 'terracotta-olive' | 'cool-blue';
export type ColorScheme = DarkColorScheme | LightColorScheme | string;
```

### AppSettings -- add after `animations_enabled`:

```ts
dark_color_scheme: string;
light_color_scheme: string;
adaptive_time_enabled: boolean;
adaptive_battery_enabled: boolean;
```

### UpdateSettingsData -- add after `animations_enabled`:

```ts
dark_color_scheme?: string;
light_color_scheme?: string;
adaptive_time_enabled?: boolean;
adaptive_battery_enabled?: boolean;
```

### Test mock -- add after `animations_enabled: true,`:

```ts
dark_color_scheme: 'nord',
light_color_scheme: 'warm-sand',
adaptive_time_enabled: false,
adaptive_battery_enabled: false,
```

**Verify:** `pnpm test`

**Commit:** `git commit -m "feat(settings): add color scheme types and IPC fields"`

---

## Task 3: Built-in Color Scheme CSS Files

**Files:**
- Create: `src/styles/schemes/dark-nord.css` (empty -- matches base)
- Create: `src/styles/schemes/dark-deep-navy.css`
- Create: `src/styles/schemes/dark-prismic-teal.css`
- Create: `src/styles/schemes/dark-charcoal-lime.css`
- Create: `src/styles/schemes/dark-deep-ocean-mint.css`
- Create: `src/styles/schemes/dark-twilight-purple.css`
- Create: `src/styles/schemes/light-warm-sand.css`
- Create: `src/styles/schemes/light-cool-grey.css`
- Create: `src/styles/schemes/light-terracotta-olive.css`
- Create: `src/styles/schemes/light-cool-blue.css`
- Modify: `src/index.css` (add imports)

Each file uses compound selector `[data-theme="<dark|light>"][data-scheme="<id>"]` and overrides all CSS variables from `themes.css`. See design doc for full color values.

Import in `src/index.css` after line 2:

```css
@import "./styles/schemes/dark-nord.css";
@import "./styles/schemes/dark-deep-navy.css";
@import "./styles/schemes/dark-prismic-teal.css";
@import "./styles/schemes/dark-charcoal-lime.css";
@import "./styles/schemes/dark-deep-ocean-mint.css";
@import "./styles/schemes/dark-twilight-purple.css";
@import "./styles/schemes/light-warm-sand.css";
@import "./styles/schemes/light-cool-grey.css";
@import "./styles/schemes/light-terracotta-olive.css";
@import "./styles/schemes/light-cool-blue.css";
```

**Verify:** `pnpm dev` -- app renders, no CSS errors

**Commit:** `git commit -m "feat(theme): add 10 built-in color scheme CSS files"`

---

## Task 4: Settings Store -- Color Scheme Support

**Files:**
- Modify: `src/shared/stores/settingsStore.ts`

### Update `applyTheme` to set `data-scheme`:

```ts
function applyTheme(theme: Theme, darkScheme?: string, lightScheme?: string) {
  const resolved = theme === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme
  document.documentElement.setAttribute('data-theme', resolved)
  const scheme = resolved === 'dark' ? (darkScheme ?? 'nord') : (lightScheme ?? 'warm-sand')
  document.documentElement.setAttribute('data-scheme', scheme)
}
```

### Update `load` to pass schemes:

```ts
applyTheme(settings.theme, settings.dark_color_scheme, settings.light_color_scheme)
```

### Update `update` to reapply on scheme change:

```ts
if (patch.theme || patch.dark_color_scheme || patch.light_color_scheme) {
  const current = get().settings
  if (current) {
    applyTheme(patch.theme ?? current.theme, patch.dark_color_scheme ?? current.dark_color_scheme, patch.light_color_scheme ?? current.light_color_scheme)
  }
}
```

### Add `setColorScheme` action to interface and store:

```ts
setColorScheme: async (type: 'dark' | 'light', scheme: string) => {
  const current = get().settings
  if (!current) return
  const darkScheme = type === 'dark' ? scheme : current.dark_color_scheme
  const lightScheme = type === 'light' ? scheme : current.light_color_scheme
  applyTheme(current.theme, darkScheme, lightScheme)
  const patch = type === 'dark' ? { dark_color_scheme: scheme } : { light_color_scheme: scheme }
  set({ settings: { ...current, ...patch } })
  try { await get().update(patch) } catch (e) { console.error('Failed to persist color scheme:', e) }
},
```

**Verify:** `pnpm test`

**Commit:** `git commit -m "feat(theme): add color scheme support to settings store"`

---

## Task 5: Adaptive Theme Hook

**Files:**
- Create: `src/shared/hooks/useAdaptiveTheme.ts`
- Modify: `src/app/useAppInit.ts`

Hook manages two CSS filters on `<html>`:
1. **Time tint:** `sepia(0-5%) hue-rotate(0 to -3deg)` based on hour. Interval every 15min.
2. **Battery dim:** `brightness(0.85)` when on battery. Listens to `chargingchange`.

Wire into `useAppInit.ts` -- call `useAdaptiveTheme()` inside the hook body.

**Verify:** `pnpm test`

**Commit:** `git commit -m "feat(theme): add adaptive time tint and battery dimming hook"`

---

## Task 6: Theme Import Utilities

**Files:**
- Create: `src/shared/lib/theme-import.ts`
- Create: `src/shared/lib/vscode-theme-adapter.ts`

### theme-import.ts

- `COLOR_KEYS` constant: all 17 required CSS variable names
- `validateNativeTheme(data)`: validates JSON against native schema, auto-generates soft variants
- `toSoft(hex, alpha)`: converts hex to rgba
- `generateCustomCSS(id, theme)`: generates CSS rule string
- `injectCustomThemeCSS(id, theme)`: injects `<style>` tag into document
- `removeCustomThemeCSS(id)`: removes injected style

### vscode-theme-adapter.ts

- `VSCODE_MAP`: maps 17 VS Code workbench keys to our variable names
- `convertVSCodeTheme(data)`: parses VS Code theme JSON, auto-detects dark/light, fills missing from fallback, generates soft variants

**Verify:** `pnpm test`

**Commit:** `git commit -m "feat(theme): add native and VS Code theme import utilities"`

---

## Task 7: Settings Panel UI

**Files:**
- Modify: `src/features/settings/SettingsPanel.tsx`

Add to Appearance group (between Theme and Animations):
- Dark color scheme Select (6 built-in + custom)
- Light color scheme Select (4 built-in + custom)
- Import theme... Button (opens Tauri file dialog, validates, injects CSS)
- Adaptive time Switch
- Battery saver Switch (hidden if Battery API unavailable)

New imports: `Button`, `useState`, theme-import utils, `@tauri-apps/plugin-dialog`, `@tauri-apps/plugin-fs`.

**Verify:** `pnpm test`

**Commit:** `git commit -m "feat(settings): add color scheme selectors and adaptive controls"`

---

## Task 8: Tests

**Files:**
- Modify: `src/features/settings/__tests__/SettingsPanel.test.tsx`
- Create: `src/shared/lib/__tests__/theme-import.test.ts`
- Create: `src/shared/lib/__tests__/vscode-theme-adapter.test.ts`

### SettingsPanel tests:
- Renders color scheme selectors
- Renders adaptive settings
- Renders import theme button

### theme-import tests:
- Accepts valid theme
- Rejects non-object, missing name, invalid type, missing color, invalid hex
- Auto-generates soft variants
- toSoft converts hex to rgba
- generateCustomCSS produces valid selector

### vscode-theme-adapter tests:
- Converts dark VS Code theme
- Detects light themes
- Rejects missing colors
- Fills missing keys from fallback

**Verify:** `pnpm test`

**Commit:** `git commit -m "test(theme): add color scheme validation and adapter tests"`

---

## Task 9: Integration Verification

Run `pnpm tauri dev` and verify:
- [ ] Dark/light scheme selects work
- [ ] All 10 built-in schemes apply correctly
- [ ] Theme toggle respects chosen scheme
- [ ] Adaptive time and battery checkboxes function
- [ ] Import works for native and VS Code formats
- [ ] Settings persist after restart
