/** All CSS variable keys that a color scheme must define. */
export const COLOR_KEYS = [
  'bg-inset', 'bg-base', 'bg-surface', 'bg-raised', 'bg-hover',
  'border', 'border-active',
  'text-0', 'text-1', 'text-2', 'text-3',
  'accent',
  'green', 'red', 'yellow', 'purple', 'teal',
] as const

export const SOFT_COLOR_KEYS = [
  'accent-soft', 'green-soft', 'red-soft', 'yellow-soft', 'purple-soft', 'teal-soft',
] as const

export interface NativeThemeFile {
  name: string
  type: 'dark' | 'light'
  colors: Record<string, string>
}

const HEX_RE = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const RGBA_RE = /^rgba?\(\s*\d+/

function isValidColor(v: string): boolean {
  return HEX_RE.test(v) || RGBA_RE.test(v)
}

/** Generate soft (semi-transparent) variant from a hex color. */
export function toSoft(hex: string, alpha = 0.1): string {
  const c = hex.replace('#', '')
  const r = parseInt(c.substring(0, 2), 16)
  const g = parseInt(c.substring(2, 4), 16)
  const b = parseInt(c.substring(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Validate a native theme JSON file. Returns errors or null if valid. */
export function validateNativeTheme(data: unknown): { theme: NativeThemeFile } | { errors: string[] } {
  const errors: string[] = []

  if (!data || typeof data !== 'object') {
    return { errors: ['File is not a valid JSON object'] }
  }

  const obj = data as Record<string, unknown>

  if (typeof obj.name !== 'string' || obj.name.trim() === '') {
    errors.push('Missing or empty "name" field')
  }

  if (obj.type !== 'dark' && obj.type !== 'light') {
    errors.push('"type" must be "dark" or "light"')
  }

  if (!obj.colors || typeof obj.colors !== 'object') {
    errors.push('Missing "colors" object')
    return { errors }
  }

  const colors = obj.colors as Record<string, string>

  for (const key of COLOR_KEYS) {
    if (!colors[key]) {
      errors.push(`Missing required color: "${key}"`)
    } else if (!isValidColor(colors[key])) {
      errors.push(`Invalid color value for "${key}": ${colors[key]}`)
    }
  }

  if (errors.length > 0) return { errors }

  const fullColors = { ...colors }
  for (const softKey of SOFT_COLOR_KEYS) {
    if (!fullColors[softKey]) {
      const baseKey = softKey.replace('-soft', '')
      if (fullColors[baseKey] && HEX_RE.test(fullColors[baseKey])) {
        fullColors[softKey] = toSoft(fullColors[baseKey])
      }
    }
  }

  return {
    theme: {
      name: (obj.name as string).trim(),
      type: obj.type as 'dark' | 'light',
      colors: fullColors,
    },
  }
}

/** Generate a CSS rule string for a custom theme. */
export function generateCustomCSS(id: string, theme: NativeThemeFile): string {
  const selector = `[data-theme="${theme.type}"][data-scheme="${id}"]`
  const vars = Object.entries(theme.colors)
    .map(([key, value]) => `  --${key}: ${value};`)
    .join('\n')
  return `${selector} {\n${vars}\n}`
}

/** Inject a custom theme's CSS into the document. Returns the style element. */
export function injectCustomThemeCSS(id: string, theme: NativeThemeFile): HTMLStyleElement {
  removeCustomThemeCSS(id)

  const style = document.createElement('style')
  style.setAttribute('data-custom-theme', id)
  style.textContent = generateCustomCSS(id, theme)
  document.head.appendChild(style)
  return style
}

/** Remove a custom theme's CSS from the document. */
export function removeCustomThemeCSS(id: string): void {
  const existing = document.querySelector(`style[data-custom-theme="${id}"]`)
  if (existing) existing.remove()
}
