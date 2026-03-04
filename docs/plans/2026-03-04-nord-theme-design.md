# Nord Theme Design

Replace the current dark/light color palettes with Nord colors. No structural changes -- same `[data-theme]` selectors, same CSS variable names, same Tailwind `@theme` mappings.

## Scope

Only `src/styles/themes.css` changes. One file, value-only swap.

## Nord Palette Reference

- Polar Night (dark bg): `#2E3440` `#3B4252` `#434C5E` `#4C566A`
- Snow Storm (light bg): `#D8DEE9` `#E5E9F0` `#ECEFF4`
- Frost (accents): `#8FBCBB` `#88C0D0` `#81A1C1` `#5E81AC`
- Aurora (status): `#BF616A` `#D08770` `#EBCB8B` `#A3BE8C` `#B48EAD`

## Decisions

- Accent: Nord8 (`#88C0D0`) for dark, Nord10 (`#5E81AC`) for light
- Status colors: Full Nord Aurora palette
- Light theme status colors darkened for contrast on Snow Storm backgrounds

## Dark Theme Mapping

| Token | Nord Value | Source |
|-|-|-|
| `--bg-inset` | `#242933` | Darker than Nord0 |
| `--bg-base` | `#2E3440` | Nord0 |
| `--bg-surface` | `#3B4252` | Nord1 |
| `--bg-raised` | `#434C5E` | Nord2 |
| `--bg-hover` | `#4C566A` | Nord3 |
| `--border` | `#4C566A` | Nord3 |
| `--border-active` | `#5E81AC` | Nord10 |
| `--text-0` | `#ECEFF4` | Nord6 |
| `--text-1` | `#D8DEE9` | Nord4 |
| `--text-2` | `#7b88a1` | Midpoint Nord3/Nord4 |
| `--text-3` | `#616E88` | Lighter Nord3 |
| `--accent` | `#88C0D0` | Nord8 |
| `--green` | `#A3BE8C` | Nord14 |
| `--red` | `#BF616A` | Nord11 |
| `--yellow` | `#EBCB8B` | Nord13 |
| `--purple` | `#B48EAD` | Nord15 |
| `--teal` | `#8FBCBB` | Nord7 |

## Light Theme Mapping

| Token | Nord Value | Source |
|-|-|-|
| `--bg-inset` | `#D8DEE9` | Nord4 |
| `--bg-base` | `#ECEFF4` | Nord6 |
| `--bg-surface` | `#FFFFFF` | White |
| `--bg-raised` | `#E5E9F0` | Nord5 |
| `--bg-hover` | `#D8DEE9` | Nord4 |
| `--border` | `#C8CED9` | Slightly darker Nord4 |
| `--border-active` | `#5E81AC` | Nord10 |
| `--text-0` | `#2E3440` | Nord0 |
| `--text-1` | `#3B4252` | Nord1 |
| `--text-2` | `#4C566A` | Nord3 |
| `--text-3` | `#7b88a1` | Midpoint |
| `--accent` | `#5E81AC` | Nord10 |
| `--green` | `#6d8a5e` | Darkened Nord14 |
| `--red` | `#a5434b` | Darkened Nord11 |
| `--yellow` | `#a18243` | Darkened Nord13 |
| `--purple` | `#8c5f85` | Darkened Nord15 |
| `--teal` | `#5f8f8e` | Darkened Nord7 |
