import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderHook } from '@testing-library/react'
import type { Endpoint, MockConfig } from '@/shared/types'

const mockDeleteEndpoint = vi.fn().mockResolvedValue(undefined)
const mockRestoreEndpoint = vi.fn().mockResolvedValue(undefined)
let mockConfirmBeforeDelete = true

const storeState = { deleteEndpoint: mockDeleteEndpoint, restoreEndpoint: mockRestoreEndpoint }

const useEndpointStore = Object.assign(
  (selector: (s: Record<string, unknown>) => unknown) => selector(storeState),
  { getState: () => storeState },
)

vi.mock('@/shared/stores', () => ({
  useEndpointStore,
  useSettingsStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ settings: { confirm_before_delete: mockConfirmBeforeDelete } }),
}))

vi.mock('sonner', () => ({
  toast: vi.fn(),
}))

const { DeleteEndpointDialog, useDeleteEndpoint } = await import('../DeleteEndpointDialog')

const mockConfig: MockConfig = {
  response_type: 'static',
  status_code: 200,
  headers: { 'Content-Type': 'application/json' },
  body: '{"ok":true}',
  delay: null,
  variations: [],
  strict_templates: false,
  callbacks: [],
}

const mockEndpoint: Endpoint = {
  id: 'ep-1',
  project_id: 'proj-1',
  endpoint_type: 'mock',
  name: 'Test',
  path: '/api/test',
  method: 'GET',
  enabled: true,
  config: mockConfig,
  operation_id: null,
  folder_path: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('DeleteEndpointDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDeleteEndpoint.mockResolvedValue(undefined)
  })

  it('renders nothing when endpoint is null', () => {
    const { container } = render(
      <DeleteEndpointDialog endpoint={null} open={true} onOpenChange={() => {}} />
    )
    expect(container.innerHTML).toBe('')
  })

  it('shows endpoint method and path in confirmation text', () => {
    render(
      <DeleteEndpointDialog endpoint={mockEndpoint} open={true} onOpenChange={() => {}} />
    )
    expect(screen.getByText('Delete endpoint?')).toBeInTheDocument()
    expect(screen.getByText('GET /api/test')).toBeInTheDocument()
  })

  it('calls deleteEndpoint when Delete button is clicked', async () => {
    const user = userEvent.setup()
    render(
      <DeleteEndpointDialog endpoint={mockEndpoint} open={true} onOpenChange={() => {}} />
    )

    await user.click(screen.getByRole('button', { name: /delete/i }))

    expect(mockDeleteEndpoint).toHaveBeenCalledWith('ep-1')
  })

  it('does not call deleteEndpoint when Cancel is clicked', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <DeleteEndpointDialog endpoint={mockEndpoint} open={true} onOpenChange={onOpenChange} />
    )

    await user.click(screen.getByRole('button', { name: /cancel/i }))

    expect(mockDeleteEndpoint).not.toHaveBeenCalled()
  })
})

describe('useDeleteEndpoint', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockConfirmBeforeDelete = true
    mockDeleteEndpoint.mockResolvedValue(undefined)
  })

  it('opens confirmation dialog when confirm_before_delete is true', () => {
    mockConfirmBeforeDelete = true
    const { result } = renderHook(() => useDeleteEndpoint())
    const setDialog = vi.fn()

    result.current(mockEndpoint, setDialog)

    expect(setDialog).toHaveBeenCalledWith(mockEndpoint)
    expect(mockDeleteEndpoint).not.toHaveBeenCalled()
  })

  it('deletes immediately when confirm_before_delete is false', () => {
    mockConfirmBeforeDelete = false
    const { result } = renderHook(() => useDeleteEndpoint())
    const setDialog = vi.fn()

    result.current(mockEndpoint, setDialog)

    expect(setDialog).not.toHaveBeenCalled()
    expect(mockDeleteEndpoint).toHaveBeenCalledWith('ep-1')
  })
})
