import { create } from 'zustand'
import { settingsCommands } from '@/services/tauri'
import type { AppSettings, Theme } from '@/shared/types'
import type { UpdateSettingsData } from '@/services/tauri/settings'

interface SettingsState {
  settings: AppSettings | null
  loading: boolean
  load: () => Promise<void>
  update: (patch: UpdateSettingsData) => Promise<void>
  setStartOnBoot: (enabled: boolean) => Promise<void>
  setTheme: (theme: Theme) => Promise<void>
  setColorScheme: (type: 'dark' | 'light', scheme: string) => Promise<void>
}

function applyTheme(theme: Theme, darkScheme?: string, lightScheme?: string) {
  const resolved = theme === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme
  document.documentElement.setAttribute('data-theme', resolved)

  const scheme = resolved === 'dark'
    ? (darkScheme ?? 'nord')
    : (lightScheme ?? 'warm-sand')
  document.documentElement.setAttribute('data-scheme', scheme)
  console.log('[theme] applied:', { resolved, scheme, darkScheme, lightScheme })
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  loading: false,

  load: async () => {
    set({ loading: true })
    try {
      const settings = await settingsCommands.get()
      applyTheme(settings.theme, settings.dark_color_scheme, settings.light_color_scheme)
      set({ settings, loading: false })
    } catch (e) {
      console.error('Failed to load settings:', e)
      set({ loading: false })
    }
  },

  update: async (patch) => {
    const current = get().settings
    if (!current) return
    const updated = await settingsCommands.update(patch)
    if (patch.theme || patch.dark_color_scheme || patch.light_color_scheme) {
      const current2 = get().settings
      if (current2) {
        const theme = patch.theme ?? current2.theme
        const darkScheme = patch.dark_color_scheme ?? current2.dark_color_scheme
        const lightScheme = patch.light_color_scheme ?? current2.light_color_scheme
        applyTheme(theme, darkScheme, lightScheme)
      }
    }
    set({ settings: updated })
  },

  setStartOnBoot: async (enabled) => {
    const current = get().settings
    if (!current) return
    try {
      const updated = await settingsCommands.setStartOnBoot(enabled)
      set({ settings: updated })
    } catch (e) {
      console.error('Failed to set start on boot:', e)
    }
  },

  setTheme: async (theme) => {
    const current = get().settings
    applyTheme(theme, current?.dark_color_scheme, current?.light_color_scheme)
    if (current) {
      set({ settings: { ...current, theme } })
    }
    try {
      await get().update({ theme })
    } catch (e) {
      console.error('Failed to persist theme:', e)
    }
  },

  setColorScheme: async (type, scheme) => {
    const current = get().settings
    if (!current) return

    const darkScheme = type === 'dark' ? scheme : current.dark_color_scheme
    const lightScheme = type === 'light' ? scheme : current.light_color_scheme
    applyTheme(current.theme, darkScheme, lightScheme)

    const patch = type === 'dark'
      ? { dark_color_scheme: scheme }
      : { light_color_scheme: scheme }
    set({ settings: { ...current, ...patch } })
    try {
      const updated = await settingsCommands.update(patch)
      console.log('[theme] rust returned:', { dark: updated.dark_color_scheme, light: updated.light_color_scheme })
      set({ settings: updated })
    } catch (e) {
      console.error('Failed to persist color scheme:', e)
    }
  },
}))
