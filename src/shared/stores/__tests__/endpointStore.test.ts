import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Endpoint, MockConfig } from '@/shared/types'

const mockEndpoint: Endpoint = {
  id: 'ep-1',
  project_id: 'proj-1',
  endpoint_type: 'mock',
  name: 'Get Users',
  path: '/api/users',
  method: 'GET',
  enabled: true,
  config: {
    response_type: 'static',
    status_code: 200,
    headers: { 'Content-Type': 'application/json' },
    body: '[]',
    delay: null,
    variations: [],
    strict_templates: false,
    callbacks: [],
  } satisfies MockConfig,
  operation_id: null,
  folder_path: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const mockList = vi.fn()
const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockDelete = vi.fn()
const mockRestore = vi.fn()

vi.mock('@/services/tauri', () => ({
  endpointCommands: {
    list: (...args: unknown[]) => mockList(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
    restore: (...args: unknown[]) => mockRestore(...args),
  },
}))

const { useEndpointStore } = await import('../endpointStore')

describe('endpointStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useEndpointStore.setState({
      endpoints: [],
      selectedEndpointId: null,
      lastDeleted: null,
      search: '',
      loading: false,
    })
  })

  describe('loadEndpoints', () => {
    it('fetches endpoints for a project', async () => {
      mockList.mockResolvedValue([mockEndpoint])

      await useEndpointStore.getState().loadEndpoints('proj-1')

      expect(mockList).toHaveBeenCalledWith('proj-1')
      expect(useEndpointStore.getState().endpoints).toEqual([mockEndpoint])
      expect(useEndpointStore.getState().loading).toBe(false)
    })

    it('sets loading false on error', async () => {
      mockList.mockRejectedValue(new Error('network'))

      await useEndpointStore.getState().loadEndpoints('proj-1')

      expect(useEndpointStore.getState().endpoints).toEqual([])
      expect(useEndpointStore.getState().loading).toBe(false)
    })

    it('clears selection when loading new project', async () => {
      useEndpointStore.setState({ selectedEndpointId: 'ep-1' })
      mockList.mockResolvedValue([])

      await useEndpointStore.getState().loadEndpoints('proj-2')

      expect(useEndpointStore.getState().selectedEndpointId).toBeNull()
    })
  })

  describe('createEndpoint', () => {
    it('creates endpoint and selects it', async () => {
      const newEndpoint = { ...mockEndpoint, id: 'ep-2', name: 'New' }
      mockCreate.mockResolvedValue(newEndpoint)

      await useEndpointStore.getState().createEndpoint({
        project_id: 'proj-1',
        endpoint_type: 'mock',
        name: 'New',
        path: '/api/new',
        method: 'POST',
        config: mockEndpoint.config,
      })

      expect(mockCreate).toHaveBeenCalledOnce()
      expect(useEndpointStore.getState().endpoints).toContainEqual(newEndpoint)
      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-2')
    })
  })

  describe('updateEndpoint', () => {
    it('updates endpoint in list', async () => {
      useEndpointStore.setState({ endpoints: [mockEndpoint] })
      const updated = { ...mockEndpoint, name: 'Updated' }
      mockUpdate.mockResolvedValue(updated)

      await useEndpointStore.getState().updateEndpoint('ep-1', { name: 'Updated' })

      expect(mockUpdate).toHaveBeenCalledWith('ep-1', { name: 'Updated' }, 'mock')
      expect(useEndpointStore.getState().endpoints[0].name).toBe('Updated')
    })
  })

  describe('deleteEndpoint', () => {
    it('removes endpoint and clears selection if deleted', async () => {
      useEndpointStore.setState({
        endpoints: [mockEndpoint],
        selectedEndpointId: 'ep-1',
      })
      mockDelete.mockResolvedValue(undefined)

      await useEndpointStore.getState().deleteEndpoint('ep-1')

      expect(mockDelete).toHaveBeenCalledWith('ep-1')
      expect(useEndpointStore.getState().endpoints).toEqual([])
      expect(useEndpointStore.getState().selectedEndpointId).toBeNull()
    })

    it('keeps selection if different endpoint deleted', async () => {
      const ep2 = { ...mockEndpoint, id: 'ep-2' }
      useEndpointStore.setState({
        endpoints: [mockEndpoint, ep2],
        selectedEndpointId: 'ep-2',
      })
      mockDelete.mockResolvedValue(undefined)

      await useEndpointStore.getState().deleteEndpoint('ep-1')

      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-2')
    })
    it('captures lastDeleted on delete', async () => {
      useEndpointStore.setState({ endpoints: [mockEndpoint] })
      mockDelete.mockResolvedValue(undefined)

      await useEndpointStore.getState().deleteEndpoint('ep-1')

      expect(useEndpointStore.getState().lastDeleted).toEqual(mockEndpoint)
    })
  })

  describe('restoreEndpoint', () => {
    it('restores endpoint, selects it, and clears lastDeleted', async () => {
      useEndpointStore.setState({ endpoints: [], lastDeleted: mockEndpoint })
      mockRestore.mockResolvedValue(mockEndpoint)

      await useEndpointStore.getState().restoreEndpoint(mockEndpoint)

      expect(mockRestore).toHaveBeenCalledWith(mockEndpoint)
      expect(useEndpointStore.getState().endpoints).toContainEqual(mockEndpoint)
      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-1')
      expect(useEndpointStore.getState().lastDeleted).toBeNull()
    })

    it('deduplicates when restored endpoint already exists', async () => {
      useEndpointStore.setState({ endpoints: [mockEndpoint] })
      const updated = { ...mockEndpoint, name: 'Restored' }
      mockRestore.mockResolvedValue(updated)

      await useEndpointStore.getState().restoreEndpoint(mockEndpoint)

      expect(useEndpointStore.getState().endpoints).toHaveLength(1)
      expect(useEndpointStore.getState().endpoints[0].name).toBe('Restored')
    })

    it('restores the specific endpoint passed, not lastDeleted slot', async () => {
      const ep2 = { ...mockEndpoint, id: 'ep-2', name: 'Second' }
      useEndpointStore.setState({ endpoints: [], lastDeleted: mockEndpoint })
      mockRestore.mockResolvedValue(ep2)

      await useEndpointStore.getState().restoreEndpoint(ep2)

      expect(mockRestore).toHaveBeenCalledWith(ep2)
      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-2')
    })
  })

  describe('toggleEnabled', () => {
    it('flips enabled state', async () => {
      useEndpointStore.setState({ endpoints: [mockEndpoint] })
      const toggled = { ...mockEndpoint, enabled: false }
      mockUpdate.mockResolvedValue(toggled)

      await useEndpointStore.getState().toggleEnabled('ep-1')

      expect(mockUpdate).toHaveBeenCalledWith('ep-1', { enabled: false }, 'mock')
      expect(useEndpointStore.getState().endpoints[0].enabled).toBe(false)
    })
  })

  describe('selectEndpoint', () => {
    it('sets selected endpoint id', () => {
      useEndpointStore.getState().selectEndpoint('ep-1')
      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-1')
    })

    it('clears selection with null', () => {
      useEndpointStore.setState({ selectedEndpointId: 'ep-1' })
      useEndpointStore.getState().selectEndpoint(null)
      expect(useEndpointStore.getState().selectedEndpointId).toBeNull()
    })
  })

  describe('setSearch', () => {
    it('sets search text', () => {
      useEndpointStore.getState().setSearch('users')
      expect(useEndpointStore.getState().search).toBe('users')
    })
  })
})
