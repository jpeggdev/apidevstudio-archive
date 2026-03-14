# Color Scheme Preview Panel

## Problem

The settings page has dark/light color scheme dropdowns but no way to see what a scheme looks like without switching to it and navigating around the app. Users need immediate visual feedback showing every color token in the active scheme.

## Design

### Layout Change

Split `SettingsPanel` into a two-column horizontal flex layout:

- **Left column**: Existing settings content, left-justified, `max-w-md` (~448px), `overflow-y: auto`, scrolls independently
- **Right column**: New `ColorSchemePreview` component, `flex-1` fills remaining space, `overflow-y: auto` only on overflow, does not scroll with the left column

Both columns are `h-full`.

### Preview Panel Content

The preview panel contains realistic mock endpoint cards that exercise every color token in the theme system. All 23 tokens (17 base + 6 soft) are used.

#### Mock Endpoint Cards (3 cards)

Each card simulates an API endpoint row similar to the real app:

1. **GET /api/users** — uses `accent` for method badge, `bg-surface` card background, `border` for card border
2. **POST /api/users** — uses `green` for method badge, `bg-raised` card background, `border-active` for card border
3. **DELETE /api/users/:id** — uses `red` for method badge, `bg-inset` card background, `border` for card border

Each card contains:
- Method badge (colored background with soft variant)
- Path in `font-mono`
- Description text using `text-1`, `text-2`, `text-3` hierarchy
- Status badges: `200 OK` (green-soft), `401 Unauthorized` (yellow-soft), `500 Error` (red-soft)
- Tags/labels using `purple-soft`, `teal-soft`, `accent-soft`
- A small mock response code block using `bg-inset` and `font-mono`

#### Additional Elements

- **Section headers** using `text-0` (primary) and `text-2` (subtitle) to show text hierarchy
- **Hover states** demonstrated with `bg-hover` on interactive elements
- **Input field** with `border` and `border-active` focus state
- **Toggle/switch** showing accent color
- **Button variants**: primary (accent), destructive (red), outline (border), ghost (bg-hover)

### Color Token Coverage

| Token | Used In |
|-------|---------|
| bg-inset | Code block backgrounds, third card bg |
| bg-base | Preview panel background |
| bg-surface | First card background |
| bg-raised | Second card background |
| bg-hover | Hover states on interactive rows |
| border | Card borders, input borders |
| border-active | Focused input, second card border |
| text-0 | Card titles, section headers |
| text-1 | Endpoint paths, descriptions |
| text-2 | Subtitles, timestamps |
| text-3 | Placeholder text, disabled labels |
| accent | GET badge, primary button, toggle |
| accent-soft | Tag background |
| green | POST badge, success status |
| green-soft | Success status badge bg |
| red | DELETE badge, error status, destructive button |
| red-soft | Error status badge bg |
| yellow | Warning status |
| yellow-soft | Warning status badge bg |
| purple | Tag badge |
| purple-soft | Tag badge bg |
| teal | Tag badge |
| teal-soft | Tag badge bg |

### Fonts

- `font-sans` (Inter): All UI text — labels, descriptions, badges
- `font-mono` (SF Mono/Cascadia): Endpoint paths, code blocks, status codes

### Implementation

Single new file: `src/features/settings/ColorSchemePreview.tsx`

Modification to: `src/features/settings/SettingsPanel.tsx` — wrap existing content in flex layout, add preview component

No new dependencies. Uses only existing Tailwind classes mapped to CSS custom properties.
