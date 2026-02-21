import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Project } from '@/shared/types'

const mockProject: Project = {
  id: 'proj-1',
  name: 'My API',
  description: 'Test desc',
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

const mockList = vi.fn()
const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockDelete = vi.fn()

vi.mock('@/services/tauri', () => ({
  projectCommands: {
    list: (...args: unknown[]) => mockList(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}))

const { useProjectStore } = await import('@/shared/stores/projectStore')
const { ProjectDialog } = await import('../ProjectDialog')

describe('ProjectDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useProjectStore.setState({
      projects: [mockProject],
      activeProject: mockProject,
      loading: false,
    })
  })

  describe('create mode', () => {
    it('renders create dialog with empty fields', () => {
      render(<ProjectDialog open mode="create" onClose={vi.fn()} />)

      expect(screen.getByText('New Project')).toBeInTheDocument()
      expect(screen.getByLabelText('Name')).toHaveValue('')
      expect(screen.getByLabelText('Port')).toHaveValue(3000)
    })

    it('calls create and closes on submit', async () => {
      const newProject = { ...mockProject, id: 'proj-new', name: 'New API', port: 4000 }
      mockCreate.mockResolvedValue(newProject)
      mockList.mockResolvedValue([mockProject, newProject])
      const onClose = vi.fn()
      const user = userEvent.setup()

      render(<ProjectDialog open mode="create" onClose={onClose} />)

      await user.clear(screen.getByLabelText('Name'))
      await user.type(screen.getByLabelText('Name'), 'New API')
      await user.clear(screen.getByLabelText('Port'))
      await user.type(screen.getByLabelText('Port'), '4000')
      await user.click(screen.getByRole('button', { name: 'Create' }))

      await waitFor(() => {
        expect(mockCreate).toHaveBeenCalledWith('New API', 4000)
        expect(onClose).toHaveBeenCalled()
      })
    })

    it('shows error when create fails', async () => {
      mockCreate.mockRejectedValue(new Error('Project limit reached'))
      const user = userEvent.setup()

      render(<ProjectDialog open mode="create" onClose={vi.fn()} />)

      await user.clear(screen.getByLabelText('Name'))
      await user.type(screen.getByLabelText('Name'), 'Test')
      await user.click(screen.getByRole('button', { name: 'Create' }))

      await waitFor(() => {
        expect(screen.getByText('Project limit reached')).toBeInTheDocument()
      })
    })

    it('disables submit when name is empty', () => {
      render(<ProjectDialog open mode="create" onClose={vi.fn()} />)

      expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled()
    })
  })

  describe('edit mode', () => {
    it('renders edit dialog with pre-filled fields', () => {
      render(
        <ProjectDialog open mode="edit" project={mockProject} onClose={vi.fn()} />
      )

      expect(screen.getByText('Edit Project')).toBeInTheDocument()
      expect(screen.getByLabelText('Name')).toHaveValue('My API')
      expect(screen.getByLabelText('Port')).toHaveValue(3000)
      expect(screen.getByLabelText('Description')).toHaveValue('Test desc')
    })

    it('calls update and closes on submit', async () => {
      mockUpdate.mockResolvedValue({ ...mockProject, name: 'Renamed' })
      mockList.mockResolvedValue([{ ...mockProject, name: 'Renamed' }])
      const onClose = vi.fn()
      const user = userEvent.setup()

      render(
        <ProjectDialog open mode="edit" project={mockProject} onClose={onClose} />
      )

      await user.clear(screen.getByLabelText('Name'))
      await user.type(screen.getByLabelText('Name'), 'Renamed')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(mockUpdate).toHaveBeenCalledWith('proj-1', {
          name: 'Renamed',
          port: 3000,
          description: 'Test desc',
        })
        expect(onClose).toHaveBeenCalled()
      })
    })
  })

  it('validates port range', async () => {
    const user = userEvent.setup()

    render(<ProjectDialog open mode="create" onClose={vi.fn()} />)

    await user.clear(screen.getByLabelText('Name'))
    await user.type(screen.getByLabelText('Name'), 'Test')
    await user.clear(screen.getByLabelText('Port'))
    await user.type(screen.getByLabelText('Port'), '80')
    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => {
      expect(screen.getByText(/Port must be between 1024 and 65535/)).toBeInTheDocument()
    })
    expect(mockCreate).not.toHaveBeenCalled()
  })
})
