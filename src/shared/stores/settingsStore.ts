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
}

function applyTheme(theme: Theme) {
  const resolved = theme === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme
  document.documentElement.setAttribute('data-theme', resolved)
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  loading: false,

  load: async () => {
    set({ loading: true })
    try {
      const settings = await settingsCommands.get()
      applyTheme(settings.theme)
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
    if (patch.theme) applyTheme(patch.theme)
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
    applyTheme(theme)
    const current = get().settings
    if (current) {
      set({ settings: { ...current, theme } })
    }
    try {
      await get().update({ theme })
    } catch (e) {
      console.error('Failed to persist theme:', e)
    }
  },
}))
