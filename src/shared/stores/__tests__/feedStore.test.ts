import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { RequestSummary } from '@/shared/types'

const mockList = vi.fn()
const mockStar = vi.fn()
const mockDeleteAll = vi.fn()

vi.mock('@/services/tauri', () => ({
  requestCommands: {
    list: (...args: unknown[]) => mockList(...args),
    star: (...args: unknown[]) => mockStar(...args),
    deleteAll: (...args: unknown[]) => mockDeleteAll(...args),
  },
}))

const { useFeedStore } = await import('../feedStore')

const makeRequest = (overrides: Partial<RequestSummary> = {}): RequestSummary => ({
  id: 'req-1',
  method: 'GET',
  path: '/api/users',
  status_code: 200,
  duration: 42,
  is_starred: false,
  timestamp: '2026-01-01T00:00:00Z',
  endpoint_type: 'mock',
  ...overrides,
})

describe('feedStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useFeedStore.setState({
      requests: [],
      selectedId: null,
      filters: { types: [], errorsOnly: false, search: '' },
      loading: false,
    })
  })

  describe('load', () => {
    it('fetches requests and converts to summaries', async () => {
      mockList.mockResolvedValue([{
        id: 'req-1',
        project_id: 'proj-1',
        endpoint_id: null,
        method: 'GET',
        path: '/api/users',
        query: {},
        headers: {},
        body: null,
        status_code: 200,
        response_headers: null,
        response_body: null,
        ip: null,
        forwarded_for: null,
        session_id: null,
        duration: 42,
        is_starred: false,
        is_recording: false,
        tags: [],
        timestamp: '2026-01-01T00:00:00Z',
      }])

      await useFeedStore.getState().load('proj-1')

      expect(mockList).toHaveBeenCalledWith('proj-1', {})
      expect(useFeedStore.getState().requests).toHaveLength(1)
      expect(useFeedStore.getState().requests[0].id).toBe('req-1')
      expect(useFeedStore.getState().loading).toBe(false)
    })

    it('sets loading false on error', async () => {
      mockList.mockRejectedValue(new Error('network'))

      await useFeedStore.getState().load('proj-1')

      expect(useFeedStore.getState().loading).toBe(false)
    })
  })

  describe('addRequest', () => {
    it('prepends new request', () => {
      const existing = makeRequest({ id: 'req-old' })
      useFeedStore.setState({ requests: [existing] })

      const newReq = makeRequest({ id: 'req-new', path: '/api/orders' })
      useFeedStore.getState().addRequest(newReq)

      const requests = useFeedStore.getState().requests
      expect(requests).toHaveLength(2)
      expect(requests[0].id).toBe('req-new')
      expect(requests[1].id).toBe('req-old')
    })
  })

  describe('star', () => {
    it('toggles star state', async () => {
      mockStar.mockResolvedValue(undefined)
      useFeedStore.setState({ requests: [makeRequest()] })

      await useFeedStore.getState().star('req-1')

      expect(mockStar).toHaveBeenCalledWith('req-1', true)
      expect(useFeedStore.getState().requests[0].is_starred).toBe(true)
    })

    it('unstars a starred request', async () => {
      mockStar.mockResolvedValue(undefined)
      useFeedStore.setState({ requests: [makeRequest({ is_starred: true })] })

      await useFeedStore.getState().star('req-1')

      expect(mockStar).toHaveBeenCalledWith('req-1', false)
      expect(useFeedStore.getState().requests[0].is_starred).toBe(false)
    })
  })

  describe('deleteAll', () => {
    it('clears all requests and selection', async () => {
      mockDeleteAll.mockResolvedValue(undefined)
      useFeedStore.setState({
        requests: [makeRequest()],
        selectedId: 'req-1',
      })

      await useFeedStore.getState().deleteAll('proj-1')

      expect(mockDeleteAll).toHaveBeenCalledWith('proj-1')
      expect(useFeedStore.getState().requests).toEqual([])
      expect(useFeedStore.getState().selectedId).toBeNull()
    })
  })

  describe('getFiltered', () => {
    const requests = [
      makeRequest({ id: '1', method: 'GET', path: '/api/users', status_code: 200, endpoint_type: 'mock' }),
      makeRequest({ id: '2', method: 'POST', path: '/api/users', status_code: 201, endpoint_type: 'mock' }),
      makeRequest({ id: '3', method: 'GET', path: '/api/orders', status_code: 500, endpoint_type: 'proxy' }),
      makeRequest({ id: '4', method: 'DELETE', path: '/api/users/1', status_code: 404, endpoint_type: 'webhook' }),
    ]

    beforeEach(() => {
      useFeedStore.setState({ requests })
    })

    it('returns all requests with no filters', () => {
      expect(useFeedStore.getState().getFiltered()).toHaveLength(4)
    })

    it('filters by endpoint type', () => {
      useFeedStore.setState({ filters: { types: ['mock'], errorsOnly: false, search: '' } })
      const filtered = useFeedStore.getState().getFiltered()
      expect(filtered).toHaveLength(2)
      expect(filtered.every((r) => r.endpoint_type === 'mock')).toBe(true)
    })

    it('filters errors only', () => {
      useFeedStore.setState({ filters: { types: [], errorsOnly: true, search: '' } })
      const filtered = useFeedStore.getState().getFiltered()
      expect(filtered).toHaveLength(2)
      expect(filtered.every((r) => r.status_code >= 400)).toBe(true)
    })

    it('filters by method keyword in search', () => {
      useFeedStore.setState({ filters: { types: [], errorsOnly: false, search: 'GET' } })
      const filtered = useFeedStore.getState().getFiltered()
      expect(filtered).toHaveLength(2)
      expect(filtered.every((r) => r.method === 'GET')).toBe(true)
    })

    it('filters by path in search', () => {
      useFeedStore.setState({ filters: { types: [], errorsOnly: false, search: 'orders' } })
      const filtered = useFeedStore.getState().getFiltered()
      expect(filtered).toHaveLength(1)
      expect(filtered[0].path).toBe('/api/orders')
    })

    it('combines method and path in search', () => {
      useFeedStore.setState({ filters: { types: [], errorsOnly: false, search: 'GET users' } })
      const filtered = useFeedStore.getState().getFiltered()
      expect(filtered).toHaveLength(1)
      expect(filtered[0].method).toBe('GET')
      expect(filtered[0].path).toBe('/api/users')
    })
  })
})
