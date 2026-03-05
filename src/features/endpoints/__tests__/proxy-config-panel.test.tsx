import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { ProxyConfigPanel } from '../ProxyConfigPanel'
import type { Endpoint, ProxyConfig } from '@/shared/types'

const mockUpdateEndpoint = vi.fn()

vi.mock('@/shared/stores', () => ({
  useEndpointStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ updateEndpoint: mockUpdateEndpoint }),
  useServerStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ isRunning: false, port: null, https: false }),
}))

const mockConfig: ProxyConfig = {
  target_url: 'https://api.example.com',
  change_origin: true,
  preserve_host_header: false,
  follow_redirects: true,
  max_redirects: 5,
  timeout: 30000,
  record_responses: false,
  auth: null,
  mode: 'live',
  mock_selection: 'most_recent',
  mock_match: null,
  path_rewrite: null,
}

const mockEndpoint: Endpoint = {
  id: 'ep-1',
  project_id: 'proj-1',
  endpoint_type: 'proxy',
  name: 'Proxy Test',
  path: '/api/proxy',
  method: 'GET',
  enabled: true,
  config: mockConfig,
  operation_id: null,
  folder_path: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('ProxyConfigPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders target URL and timeout fields', () => {
    render(<ProxyConfigPanel endpoint={mockEndpoint} />)
    expect(screen.getByDisplayValue('https://api.example.com')).toBeInTheDocument()
    expect(screen.getByDisplayValue('30000')).toBeInTheDocument()
  })

  it('shows max redirects when follow redirects is on', () => {
    render(<ProxyConfigPanel endpoint={mockEndpoint} />)
    expect(screen.getByDisplayValue('5')).toBeInTheDocument()
  })

  it('hides max redirects when follow redirects is off', () => {
    const noRedirects: Endpoint = {
      ...mockEndpoint,
      config: { ...mockConfig, follow_redirects: false },
    }
    render(<ProxyConfigPanel endpoint={noRedirects} />)
    expect(screen.queryByDisplayValue('5')).not.toBeInTheDocument()
  })

  it('hides mock selection when mode is live', () => {
    render(<ProxyConfigPanel endpoint={mockEndpoint} />)
    expect(screen.queryByText('Mock Selection')).not.toBeInTheDocument()
  })

  it('debounce-saves config changes after 1s', () => {
    vi.useFakeTimers()
    try {
      render(<ProxyConfigPanel endpoint={mockEndpoint} />)

      const timeoutInput = screen.getByDisplayValue('30000')
      fireEvent.change(timeoutInput, { target: { value: '5000' } })

      expect(mockUpdateEndpoint).not.toHaveBeenCalled()
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(mockUpdateEndpoint).toHaveBeenCalledWith('ep-1', {
        config: expect.objectContaining({ timeout: 5000 }),
      })
    } finally {
      vi.useRealTimers()
    }
  })
})
