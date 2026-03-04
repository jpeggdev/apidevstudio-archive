import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SettingsPanel } from '../SettingsPanel'
import type { AppSettings } from '@/shared/types'

const mockSettings: AppSettings = {
  theme: 'dark',
  default_port: 3000,
  close_to_tray: false,
  minimize_on_start: false,
  scrollbar_always_visible: false,
  confirm_before_delete: true,
  animations_enabled: true,
  dark_color_scheme: 'nord',
  light_color_scheme: 'warm-sand',
  adaptive_time_enabled: false,
  adaptive_battery_enabled: false,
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
}

vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: vi.fn(),
}))

vi.mock('@tauri-apps/plugin-fs', () => ({
  readTextFile: vi.fn(),
}))

vi.mock('@/services/tauri', () => ({
  settingsCommands: {
    get: vi.fn(),
    update: vi.fn(),
    setStartOnBoot: vi.fn(),
    getStartOnBootStatus: vi.fn(),
  },
  licenseCommands: {
    getInfo: vi.fn().mockResolvedValue({
      status: 'free',
      key: null,
      email: null,
      activated_at: null,
      machine_id: null,
      limits: { max_projects: 3, max_endpoints: 10, max_requests: 500 },
    }),
    getMachineId: vi.fn().mockResolvedValue('test-machine-id'),
    activateKey: vi.fn(),
    activateEmail: vi.fn(),
    clear: vi.fn(),
    checkStatus: vi.fn(),
  },
  errorCommands: {
    list: vi.fn().mockResolvedValue([]),
    getContent: vi.fn(),
    delete: vi.fn(),
    deleteAll: vi.fn(),
  },
}))

const { useSettingsStore } = await import('@/shared/stores/settingsStore')

describe('SettingsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSettingsStore.setState({ settings: mockSettings, loading: false })
  })

  it('renders nothing when settings not loaded', () => {
    useSettingsStore.setState({ settings: null })
    const { container } = render(<SettingsPanel />)
    expect(container.innerHTML).toBe('')
  })

  it('renders all section groups', () => {
    render(<SettingsPanel />)
    expect(screen.getByText('Appearance')).toBeInTheDocument()
    expect(screen.getByText('General')).toBeInTheDocument()
    expect(screen.getByText('Server')).toBeInTheDocument()
    expect(screen.getByText('Updates')).toBeInTheDocument()
    expect(screen.getByText('MCP Server')).toBeInTheDocument()
    expect(screen.getByText('License')).toBeInTheDocument()
    expect(screen.getByText('Developer')).toBeInTheDocument()
  })

  it('renders setting descriptions', () => {
    render(<SettingsPanel />)
    expect(screen.getByText('Choose the application color theme')).toBeInTheDocument()
    expect(screen.getByText('Enable UI transition animations')).toBeInTheDocument()
    expect(screen.getByText('Default port for new projects (1-65535)')).toBeInTheDocument()
  })

  it('renders color scheme selectors', () => {
    render(<SettingsPanel />)
    expect(screen.getByText('Dark color scheme')).toBeInTheDocument()
    expect(screen.getByText('Light color scheme')).toBeInTheDocument()
    expect(screen.getByText('Color palette used in dark mode')).toBeInTheDocument()
    expect(screen.getByText('Color palette used in light mode')).toBeInTheDocument()
  })

  it('renders adaptive settings', () => {
    render(<SettingsPanel />)
    expect(screen.getByText('Adaptive time')).toBeInTheDocument()
    expect(screen.getByText('Shift color temperature based on time of day')).toBeInTheDocument()
  })

  it('renders import theme button', () => {
    render(<SettingsPanel />)
    expect(screen.getByText('Import theme...')).toBeInTheDocument()
    expect(screen.getByText('Browse...')).toBeInTheDocument()
  })
})
