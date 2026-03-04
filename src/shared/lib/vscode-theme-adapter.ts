import type { NativeThemeFile } from './theme-import'
import { toSoft, COLOR_KEYS } from './theme-import'

const VSCODE_MAP: Record<string, string> = {
  'editor.background': 'bg-base',
  'sideBar.background': 'bg-inset',
  'editorWidget.background': 'bg-surface',
  'dropdown.background': 'bg-raised',
  'list.hoverBackground': 'bg-hover',
  'panel.border': 'border',
  'focusBorder': 'border-active',
  'editor.foreground': 'text-0',
  'foreground': 'text-1',
  'descriptionForeground': 'text-2',
  'disabledForeground': 'text-3',
  'button.background': 'accent',
  'terminal.ansiGreen': 'green',
  'terminal.ansiRed': 'red',
  'terminal.ansiYellow': 'yellow',
  'terminal.ansiMagenta': 'purple',
  'terminal.ansiCyan': 'teal',
}

function isDark(hex: string): boolean {
  const c = hex.replace('#', '')
  const r = parseInt(c.substring(0, 2), 16) / 255
  const g = parseInt(c.substring(2, 4), 16) / 255
  const b = parseInt(c.substring(4, 6), 16) / 255
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance < 0.5
}

const DARK_FALLBACK: Record<string, string> = {
  'bg-inset': '#1a1a22', 'bg-base': '#22222a', 'bg-surface': '#2a2a33',
  'bg-raised': '#333340', 'bg-hover': '#3a3a48', 'border': '#3a3a48',
  'border-active': '#5599dd', 'text-0': '#e8e8f0', 'text-1': '#c0c0cc',
  'text-2': '#888898', 'text-3': '#606070', 'accent': '#5599dd',
  'green': '#66bb6a', 'red': '#ef5350', 'yellow': '#ffca28',
  'purple': '#ab47bc', 'teal': '#26a69a',
}

const LIGHT_FALLBACK: Record<string, string> = {
  'bg-inset': '#dddde4', 'bg-base': '#f5f5f8', 'bg-surface': '#ffffff',
  'bg-raised': '#ebebf0', 'bg-hover': '#e0e0e6', 'border': '#ccccdd',
  'border-active': '#3377cc', 'text-0': '#222233', 'text-1': '#444455',
  'text-2': '#666677', 'text-3': '#999aab', 'accent': '#3377cc',
  'green': '#4a8a5e', 'red': '#c04050', 'yellow': '#9a8040',
  'purple': '#7a5a80', 'teal': '#3a8a8a',
}

export function convertVSCodeTheme(data: unknown): { theme: NativeThemeFile } | { errors: string[] } {
  if (!data || typeof data !== 'object') {
    return { errors: ['File is not a valid JSON object'] }
  }

  const obj = data as Record<string, unknown>
  const colors = obj.colors as Record<string, string> | undefined

  if (!colors || typeof colors !== 'object') {
    return { errors: ['No "colors" object found. This may not be a VS Code theme file.'] }
  }

  const name = typeof obj.name === 'string' ? obj.name : 'Imported VS Code Theme'
  const bgHex = colors['editor.background'] ?? colors['background'] ?? ''
  const type = bgHex && isDark(bgHex) ? 'dark' : 'light'
  const fallback = type === 'dark' ? DARK_FALLBACK : LIGHT_FALLBACK

  const mapped: Record<string, string> = {}

  for (const [vscKey, ourKey] of Object.entries(VSCODE_MAP)) {
    if (colors[vscKey]) {
      mapped[ourKey] = colors[vscKey]
    }
  }

  for (const key of COLOR_KEYS) {
    if (!mapped[key]) {
      mapped[key] = fallback[key]
    }
  }

  for (const key of ['accent', 'green', 'red', 'yellow', 'purple', 'teal']) {
    const softKey = `${key}-soft`
    if (mapped[key] && /^#[0-9a-f]{6}$/i.test(mapped[key])) {
      mapped[softKey] = toSoft(mapped[key])
    } else {
      mapped[softKey] = fallback[key] ? toSoft(fallback[key]) : 'rgba(128,128,128,0.1)'
    }
  }

  return {
    theme: { name, type, colors: mapped },
  }
}
