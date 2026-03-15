import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeleteProjectDialog } from '../DeleteProjectDialog'
import type { Project } from '@/shared/types'

const mockRemove = vi.fn()

vi.mock('@/shared/stores', () => ({
  useProjectStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ remove: mockRemove }),
}))

const mockProject: Project = {
  id: 'proj-1',
  name: 'Test Project',
  description: 'A test project',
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

describe('DeleteProjectDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders nothing when project is null', () => {
    const { container } = render(
      <DeleteProjectDialog project={null} open={true} onOpenChange={() => {}} />
    )
    expect(container.innerHTML).toBe('')
  })

  it('shows project name in confirmation text', () => {
    render(
      <DeleteProjectDialog project={mockProject} open={true} onOpenChange={() => {}} />
    )
    expect(screen.getByText('Delete project?')).toBeInTheDocument()
    expect(screen.getByText('Test Project')).toBeInTheDocument()
  })

  it('calls remove and closes on successful delete', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    mockRemove.mockResolvedValue(undefined)

    render(
      <DeleteProjectDialog project={mockProject} open={true} onOpenChange={onOpenChange} />
    )

    await user.click(screen.getByRole('button', { name: /delete/i }))

    await waitFor(() => {
      expect(mockRemove).toHaveBeenCalledWith('proj-1')
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })
  })

  it('shows error message when delete fails', async () => {
    const user = userEvent.setup()
    mockRemove.mockRejectedValue(new Error('deletion failed'))

    render(
      <DeleteProjectDialog project={mockProject} open={true} onOpenChange={() => {}} />
    )

    await user.click(screen.getByRole('button', { name: /delete/i }))

    await waitFor(() => {
      expect(screen.getByText('deletion failed')).toBeInTheDocument()
    })
  })

  it('does not call remove when Cancel is clicked', async () => {
    const user = userEvent.setup()
    render(
      <DeleteProjectDialog project={mockProject} open={true} onOpenChange={() => {}} />
    )

    await user.click(screen.getByRole('button', { name: /cancel/i }))

    expect(mockRemove).not.toHaveBeenCalled()
  })
})
