import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { AppSettings } from '@/shared/types'

const mockSettings: AppSettings = {
  theme: 'dark',
  default_port: 3000,
  close_to_tray: false,
  minimize_on_start: false,
  scrollbar_always_visible: false,
  confirm_before_delete: true,
  animations_enabled: true,
  check_updates_on_launch: true,
  auto_download_updates: false,
  auto_install_updates: false,
  start_on_boot: false,
  mcp_port: 3001,
  mcp_auto_start: false,
  mcp_logging_mode: 'off',
  developer_mode: false,
  error_reporting_enabled: true,
  license_key: null,
  license_email: null,
  license_status: 'free',
  license_activated_at: null,
  machine_id: null,
  dark_color_scheme: 'dracula',
  light_color_scheme: 'paper',
  adaptive_time_enabled: false,
  adaptive_battery_enabled: false,
}

const mockGet = vi.fn()
const mockUpdate = vi.fn()
const mockSetStartOnBoot = vi.fn()

vi.mock('@/services/tauri', () => ({
  settingsCommands: {
    get: (...args: unknown[]) => mockGet(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    setStartOnBoot: (...args: unknown[]) => mockSetStartOnBoot(...args),
    getStartOnBootStatus: vi.fn(),
  },
}))

// Import after mock setup
const { useSettingsStore } = await import('../settingsStore')

describe('settingsStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSettingsStore.setState({ settings: null, loading: false })
    document.documentElement.removeAttribute('data-theme')
  })

  describe('load', () => {
    it('fetches settings and applies theme', async () => {
      mockGet.mockResolvedValue(mockSettings)

      await useSettingsStore.getState().load()

      expect(mockGet).toHaveBeenCalledOnce()
      expect(useSettingsStore.getState().settings).toEqual(mockSettings)
      expect(useSettingsStore.getState().loading).toBe(false)
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    })

    it('sets loading false on error', async () => {
      mockGet.mockRejectedValue(new Error('network'))

      await useSettingsStore.getState().load()

      expect(useSettingsStore.getState().settings).toBeNull()
      expect(useSettingsStore.getState().loading).toBe(false)
    })
  })

  describe('update', () => {
    it('patches settings and applies theme when theme changes', async () => {
      useSettingsStore.setState({ settings: mockSettings })
      const updated = { ...mockSettings, theme: 'light' as const }
      mockUpdate.mockResolvedValue(updated)

      await useSettingsStore.getState().update({ theme: 'light' })

      expect(mockUpdate).toHaveBeenCalledWith({ theme: 'light' })
      expect(useSettingsStore.getState().settings).toEqual(updated)
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    })

    it('does nothing when settings not loaded', async () => {
      await useSettingsStore.getState().update({ theme: 'light' })

      expect(mockUpdate).not.toHaveBeenCalled()
    })
  })

  describe('setStartOnBoot', () => {
    it('calls setStartOnBoot command and updates settings', async () => {
      useSettingsStore.setState({ settings: mockSettings })
      const updated = { ...mockSettings, start_on_boot: true }
      mockSetStartOnBoot.mockResolvedValue(updated)

      await useSettingsStore.getState().setStartOnBoot(true)

      expect(mockSetStartOnBoot).toHaveBeenCalledWith(true)
      expect(useSettingsStore.getState().settings?.start_on_boot).toBe(true)
    })

    it('does nothing when settings not loaded', async () => {
      await useSettingsStore.getState().setStartOnBoot(true)

      expect(mockSetStartOnBoot).not.toHaveBeenCalled()
    })
  })

  describe('setTheme', () => {
    it('applies theme immediately then persists', async () => {
      useSettingsStore.setState({ settings: mockSettings })
      mockUpdate.mockResolvedValue({ ...mockSettings, theme: 'light' })

      await useSettingsStore.getState().setTheme('light')

      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
      expect(useSettingsStore.getState().settings?.theme).toBe('light')
    })

    it('resolves system theme based on prefers-color-scheme', async () => {
      useSettingsStore.setState({ settings: mockSettings })
      mockUpdate.mockResolvedValue({ ...mockSettings, theme: 'system' })

      await useSettingsStore.getState().setTheme('system')

      // jsdom matchMedia defaults to no preference, resolving to 'light'
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    })
  })
})
