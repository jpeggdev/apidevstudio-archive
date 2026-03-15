import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

vi.mock('@/services/tauri', () => ({
  settingsCommands: {
    get: vi.fn(),
    update: vi.fn().mockImplementation(async (patch: Partial<AppSettings>) =>
      ({ ...mockSettings, ...patch })
    ),
  },
}))

// Import after mocks
const { StatusBar } = await import('../StatusBar')
const { useSettingsStore, useServerStore, useEndpointStore } = await import('@/shared/stores')

describe('StatusBar', () => {
  beforeEach(() => {
    useSettingsStore.setState({
      settings: { ...mockSettings },
      loading: false,
    })
    useServerStore.setState({
      isRunning: false,
      port: null,
      https: false,
      starting: false,
      stopping: false,
    })
    useEndpointStore.setState({
      endpoints: [],
    })
  })

  it('shows Stopped when server is not running', () => {
    render(<StatusBar />)
    expect(screen.getByText('Stopped')).toBeInTheDocument()
  })

  it('shows Running and port when server is running', () => {
    useServerStore.setState({ isRunning: true, port: 3000 })
    render(<StatusBar />)
    expect(screen.getByText('Running')).toBeInTheDocument()
    expect(screen.getByText('http://localhost:3000')).toBeInTheDocument()
  })

  it('shows endpoint count', () => {
    useEndpointStore.setState({
      endpoints: [
        { id: '1' } as never,
        { id: '2' } as never,
        { id: '3' } as never,
      ],
    })
    render(<StatusBar />)
    expect(screen.getByText('3 endpoints')).toBeInTheDocument()
  })

  it('shows singular endpoint when count is 1', () => {
    useEndpointStore.setState({
      endpoints: [{ id: '1' } as never],
    })
    render(<StatusBar />)
    expect(screen.getByText('1 endpoint')).toBeInTheDocument()
  })

  it('shows current theme in aria-label', () => {
    render(<StatusBar />)
    expect(screen.getByRole('button', { name: 'Theme: Dark' })).toBeInTheDocument()
  })

  it('cycles theme dark -> light -> system', async () => {
    const user = userEvent.setup()
    render(<StatusBar />)

    const btn = screen.getByRole('button', { name: /Theme:/ })
    expect(btn).toHaveAttribute('aria-label', 'Theme: Dark')

    await user.click(btn)
    expect(btn).toHaveAttribute('aria-label', 'Theme: Light')

    await user.click(btn)
    expect(btn).toHaveAttribute('aria-label', 'Theme: System')
  })
})
