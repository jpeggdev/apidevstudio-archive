import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockList = vi.fn()
const mockCreate = vi.fn()

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    minimize: vi.fn(),
    toggleMaximize: vi.fn(),
    close: vi.fn(),
  }),
}))

vi.mock('@/services/tauri', () => ({
  projectCommands: {
    list: (...args: unknown[]) => mockList(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))

const { useProjectStore } = await import('@/shared/stores/projectStore')
const { Titlebar } = await import('../Titlebar')

const mockProject = {
  id: 'proj-1',
  name: 'My API',
  description: '',
  port: 3000,
  is_running: false,
  archived: false,
  settings: {
    cors: { enabled: true },
    https: { enabled: false, cert_path: null, key_path: null },
    logging: { enabled: true, max_requests: 1000 },
    webhook: { timeout_ms: 5000 },
    contract_spec_path: null,
    contract_spec_url: null,
    contract_spec_hash: null,
  },
  path: '/tmp/test',
  default_environment_id: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const mockProject2 = {
  ...mockProject,
  id: 'proj-2',
  name: 'Other API',
  port: 3001,
}

describe('Titlebar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useProjectStore.setState({
      projects: [mockProject, mockProject2],
      activeProject: mockProject,
      loading: false,
    })
  })

  it('shows active project name and port', () => {
    render(<Titlebar />)
    expect(screen.getByText('My API')).toBeInTheDocument()
    expect(screen.getByText(':3000')).toBeInTheDocument()
  })

  it('shows placeholder when no active project', () => {
    useProjectStore.setState({ activeProject: null, projects: [] })
    render(<Titlebar />)
    expect(screen.getByText('No project')).toBeInTheDocument()
  })

  it('opens dropdown with project list on click', async () => {
    const user = userEvent.setup()
    render(<Titlebar />)

    await user.click(screen.getByRole('button', { name: /project selector/i }))

    expect(screen.getByRole('menuitem', { name: /Other API/i })).toBeInTheDocument()
  })

  it('shows running status indicator', () => {
    useProjectStore.setState({
      projects: [{ ...mockProject, is_running: true }],
      activeProject: { ...mockProject, is_running: true },
    })
    render(<Titlebar />)
    expect(screen.getByTestId('server-status-dot')).toHaveClass('bg-green-500')
  })

  it('shows stopped status indicator', () => {
    render(<Titlebar />)
    expect(screen.getByTestId('server-status-dot')).toHaveClass('bg-neutral-500')
  })
})
