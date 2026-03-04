import { describe, it, expect } from 'vitest'
import { validateNativeTheme, toSoft, generateCustomCSS } from '../theme-import'

describe('validateNativeTheme', () => {
  const validTheme = {
    name: 'Test Dark',
    type: 'dark',
    colors: {
      'bg-inset': '#0a0e14',
      'bg-base': '#0d1117',
      'bg-surface': '#161b22',
      'bg-raised': '#21262d',
      'bg-hover': '#30363d',
      'border': '#30363d',
      'border-active': '#58a6ff',
      'text-0': '#f0f6fc',
      'text-1': '#c9d1d9',
      'text-2': '#8b949e',
      'text-3': '#6e7681',
      'accent': '#58a6ff',
      'green': '#3fb950',
      'red': '#f85149',
      'yellow': '#d29922',
      'purple': '#bc8cff',
      'teal': '#39d2c0',
    },
  }

  it('accepts a valid theme', () => {
    const result = validateNativeTheme(validTheme)
    expect('theme' in result).toBe(true)
    if ('theme' in result) {
      expect(result.theme.name).toBe('Test Dark')
      expect(result.theme.type).toBe('dark')
    }
  })

  it('rejects non-object input', () => {
    const result = validateNativeTheme('not an object')
    expect('errors' in result).toBe(true)
  })

  it('rejects missing name', () => {
    const result = validateNativeTheme({ ...validTheme, name: '' })
    expect('errors' in result).toBe(true)
  })

  it('rejects invalid type', () => {
    const result = validateNativeTheme({ ...validTheme, type: 'neon' })
    expect('errors' in result).toBe(true)
  })

  it('rejects missing required color', () => {
    const { 'bg-base': _, ...missingColor } = validTheme.colors
    const result = validateNativeTheme({ ...validTheme, colors: missingColor })
    expect('errors' in result).toBe(true)
  })

  it('rejects invalid hex value', () => {
    const result = validateNativeTheme({
      ...validTheme,
      colors: { ...validTheme.colors, 'bg-base': 'not-a-color' },
    })
    expect('errors' in result).toBe(true)
  })

  it('auto-generates soft variants', () => {
    const result = validateNativeTheme(validTheme)
    if ('theme' in result) {
      expect(result.theme.colors['accent-soft']).toMatch(/^rgba\(/)
    }
  })
})

describe('toSoft', () => {
  it('converts hex to rgba', () => {
    expect(toSoft('#ff0000', 0.1)).toBe('rgba(255, 0, 0, 0.1)')
  })
})

describe('generateCustomCSS', () => {
  it('generates valid CSS selector', () => {
    const css = generateCustomCSS('my-theme', {
      name: 'Test',
      type: 'dark',
      colors: { 'bg-base': '#000000' },
    })
    expect(css).toContain('[data-theme="dark"][data-scheme="my-theme"]')
    expect(css).toContain('--bg-base: #000000;')
  })
})
