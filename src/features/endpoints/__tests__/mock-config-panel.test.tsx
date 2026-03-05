import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockConfigPanel } from '../MockConfigPanel'
import type { Endpoint, MockConfig } from '@/shared/types'

const mockUpdateEndpoint = vi.fn()

vi.mock('@/shared/stores', () => ({
  useEndpointStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ updateEndpoint: mockUpdateEndpoint }),
  useServerStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ isRunning: false, port: null, https: false }),
}))

vi.mock('../MonacoBodyEditor', () => ({
  MonacoBodyEditor: ({
    value,
    onChange,
  }: {
    value: string
    onChange: (v: string) => void
  }) => (
    <textarea
      data-testid="body-editor"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))

vi.mock('../HeadersEditor', () => ({
  HeadersEditor: () => <div data-testid="headers-editor" />,
}))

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

describe('MockConfigPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders three sub-tabs', () => {
    render(<MockConfigPanel endpoint={mockEndpoint} />)
    expect(screen.getByRole('tab', { name: /config/i })).toBeInTheDocument()
    expect(
      screen.getByRole('tab', { name: /variations/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('tab', { name: /callbacks/i })
    ).toBeInTheDocument()
  })

  it('shows config form fields on Config tab', () => {
    render(<MockConfigPanel endpoint={mockEndpoint} />)
    expect(screen.getByDisplayValue('200')).toBeInTheDocument()
    expect(screen.getByTestId('body-editor')).toHaveValue('{"ok":true}')
  })

  it('shows empty state on Variations tab', async () => {
    const user = userEvent.setup()
    render(<MockConfigPanel endpoint={mockEndpoint} />)
    await user.click(screen.getByRole('tab', { name: /variations/i }))
    expect(
      screen.getByText(/no variations configured/i)
    ).toBeInTheDocument()
  })

  it('shows empty state on Callbacks tab', async () => {
    const user = userEvent.setup()
    render(<MockConfigPanel endpoint={mockEndpoint} />)
    await user.click(screen.getByRole('tab', { name: /callbacks/i }))
    expect(
      screen.getByText(/no callbacks configured/i)
    ).toBeInTheDocument()
  })

  it('debounce-saves config changes after 1s', () => {
    vi.useFakeTimers()
    try {
      render(<MockConfigPanel endpoint={mockEndpoint} />)

      const statusInput = screen.getByDisplayValue('200')
      fireEvent.change(statusInput, { target: { value: '404' } })

      expect(mockUpdateEndpoint).not.toHaveBeenCalled()
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(mockUpdateEndpoint).toHaveBeenCalledWith('ep-1', {
        config: expect.objectContaining({ status_code: 404 }),
      })
    } finally {
      vi.useRealTimers()
    }
  })
})
