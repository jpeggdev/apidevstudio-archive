import { describe, it, expect } from 'vitest'
import { convertVSCodeTheme } from '../vscode-theme-adapter'

describe('convertVSCodeTheme', () => {
  it('converts a dark VS Code theme', () => {
    const vscode = {
      name: 'My Dark Theme',
      colors: {
        'editor.background': '#1e1e2e',
        'editor.foreground': '#cdd6f4',
        'foreground': '#bac2de',
        'sideBar.background': '#181825',
        'button.background': '#89b4fa',
        'terminal.ansiGreen': '#a6e3a1',
        'terminal.ansiRed': '#f38ba8',
        'terminal.ansiYellow': '#f9e2af',
        'terminal.ansiMagenta': '#cba6f7',
        'terminal.ansiCyan': '#94e2d5',
      },
    }

    const result = convertVSCodeTheme(vscode)
    expect('theme' in result).toBe(true)
    if ('theme' in result) {
      expect(result.theme.type).toBe('dark')
      expect(result.theme.name).toBe('My Dark Theme')
      expect(result.theme.colors['bg-base']).toBe('#1e1e2e')
      expect(result.theme.colors['accent']).toBe('#89b4fa')
      expect(result.theme.colors['accent-soft']).toMatch(/^rgba\(/)
    }
  })

  it('detects light themes', () => {
    const result = convertVSCodeTheme({
      colors: { 'editor.background': '#fafafa' },
    })
    if ('theme' in result) {
      expect(result.theme.type).toBe('light')
    }
  })

  it('rejects missing colors object', () => {
    const result = convertVSCodeTheme({ name: 'No Colors' })
    expect('errors' in result).toBe(true)
  })

  it('fills missing keys from fallback', () => {
    const result = convertVSCodeTheme({
      colors: { 'editor.background': '#1e1e2e' },
    })
    if ('theme' in result) {
      expect(result.theme.colors['bg-base']).toBe('#1e1e2e')
      expect(result.theme.colors['text-0']).toBeDefined()
      expect(result.theme.colors['accent']).toBeDefined()
    }
  })
})
