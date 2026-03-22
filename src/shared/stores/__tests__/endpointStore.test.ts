import { describe, it, expect, beforeEach } from 'vitest'
import type { Endpoint, MockConfig } from '@/shared/types'
import { createInMemoryEndpointAdapter } from '@/services/tauri/adapters/InMemoryEndpointAdapter'
import { setEndpointAdapter } from '../endpointStore'

const { useEndpointStore } = await import('../endpointStore')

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

describe('endpointStore', () => {
  beforeEach(() => {
    setEndpointAdapter(createInMemoryEndpointAdapter([mockEndpoint]))
    useEndpointStore.setState({
      endpoints: [],
      selectedEndpointId: null,
      search: '',
      loading: false,
    })
  })

  describe('loadEndpoints', () => {
    it('fetches endpoints for a project', async () => {
      await useEndpointStore.getState().loadEndpoints('proj-1')

      expect(useEndpointStore.getState().endpoints).toEqual([mockEndpoint])
      expect(useEndpointStore.getState().loading).toBe(false)
    })

    it('sets loading false on error', async () => {
      // Swap in an adapter that throws on list
      setEndpointAdapter({
        ...createInMemoryEndpointAdapter(),
        list: async () => { throw new Error('network') },
      })

      await useEndpointStore.getState().loadEndpoints('proj-1')

      expect(useEndpointStore.getState().endpoints).toEqual([])
      expect(useEndpointStore.getState().loading).toBe(false)
    })

    it('clears selection when loading new project', async () => {
      setEndpointAdapter(createInMemoryEndpointAdapter())
      useEndpointStore.setState({ selectedEndpointId: 'ep-1' })

      await useEndpointStore.getState().loadEndpoints('proj-2')

      expect(useEndpointStore.getState().selectedEndpointId).toBeNull()
    })
  })

  describe('createEndpoint', () => {
    it('creates endpoint and selects it', async () => {
      await useEndpointStore.getState().createEndpoint({
        project_id: 'proj-1',
        endpoint_type: 'mock',
        name: 'New',
        path: '/api/new',
        method: 'POST',
        config: mockEndpoint.config,
      })

      const state = useEndpointStore.getState()
      expect(state.endpoints).toHaveLength(1)
      expect(state.endpoints[0].name).toBe('New')
      expect(state.selectedEndpointId).toBe(state.endpoints[0].id)
    })
  })

  describe('updateEndpoint', () => {
    it('updates endpoint in list', async () => {
      useEndpointStore.setState({ endpoints: [mockEndpoint] })

      await useEndpointStore.getState().updateEndpoint('ep-1', { name: 'Updated' })

      expect(useEndpointStore.getState().endpoints[0].name).toBe('Updated')
    })
  })

  describe('deleteEndpoint', () => {
    it('removes endpoint and clears selection if deleted', async () => {
      useEndpointStore.setState({
        endpoints: [mockEndpoint],
        selectedEndpointId: 'ep-1',
      })

      await useEndpointStore.getState().deleteEndpoint('ep-1')

      expect(useEndpointStore.getState().endpoints).toEqual([])
      expect(useEndpointStore.getState().selectedEndpointId).toBeNull()
    })

    it('keeps selection if different endpoint deleted', async () => {
      const ep2: Endpoint = { ...mockEndpoint, id: 'ep-2' }
      setEndpointAdapter(createInMemoryEndpointAdapter([mockEndpoint, ep2]))
      useEndpointStore.setState({
        endpoints: [mockEndpoint, ep2],
        selectedEndpointId: 'ep-2',
      })

      await useEndpointStore.getState().deleteEndpoint('ep-1')

      expect(useEndpointStore.getState().selectedEndpointId).toBe('ep-2')
    })
  })

  describe('toggleEnabled', () => {
    it('flips enabled state', async () => {
      useEndpointStore.setState({ endpoints: [mockEndpoint] })

      await useEndpointStore.getState().toggleEnabled('ep-1')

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
