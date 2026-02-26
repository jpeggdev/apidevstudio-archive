import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { ApiRequest } from '@/shared/types'

const mockGet = vi.fn()

vi.mock('@/services/tauri', () => ({
  requestCommands: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}))

const { useInspectorStore } = await import('../inspectorStore')

const mockRequest: ApiRequest = {
  id: 'req-1',
  project_id: 'proj-1',
  endpoint_id: 'ep-1',
  method: 'GET',
  path: '/api/users',
  query: { page: '1' },
  headers: { 'content-type': 'application/json' },
  body: null,
  status_code: 200,
  response_headers: { 'content-type': 'application/json' },
  response_body: '{"users":[]}',
  ip: '127.0.0.1',
  forwarded_for: null,
  session_id: null,
  duration: 42,
  is_starred: false,
  is_recording: false,
  tags: [],
  timestamp: '2026-01-01T00:00:00Z',
}

describe('inspectorStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useInspectorStore.setState({
      selectedRequest: null,
      activeTab: 'overview',
      loading: false,
    })
  })

  describe('selectRequest', () => {
    it('fetches and sets request', async () => {
      mockGet.mockResolvedValue(mockRequest)

      await useInspectorStore.getState().selectRequest('req-1')

      expect(mockGet).toHaveBeenCalledWith('req-1')
      expect(useInspectorStore.getState().selectedRequest).toEqual(mockRequest)
      expect(useInspectorStore.getState().loading).toBe(false)
    })

    it('sets loading false on error', async () => {
      mockGet.mockRejectedValue(new Error('not found'))

      await useInspectorStore.getState().selectRequest('bad-id')

      expect(useInspectorStore.getState().selectedRequest).toBeNull()
      expect(useInspectorStore.getState().loading).toBe(false)
    })
  })

  describe('setActiveTab', () => {
    it('updates active tab', () => {
      useInspectorStore.getState().setActiveTab('response')
      expect(useInspectorStore.getState().activeTab).toBe('response')
    })
  })

  describe('clear', () => {
    it('resets to initial state', () => {
      useInspectorStore.setState({
        selectedRequest: mockRequest,
        activeTab: 'response',
      })

      useInspectorStore.getState().clear()

      expect(useInspectorStore.getState().selectedRequest).toBeNull()
      expect(useInspectorStore.getState().activeTab).toBe('overview')
    })
  })
})
