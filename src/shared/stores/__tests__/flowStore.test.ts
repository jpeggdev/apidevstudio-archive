import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Flow } from '@/shared/types'

const mockList = vi.fn()
const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockDelete = vi.fn()
const mockActivate = vi.fn()
const mockDeactivate = vi.fn()

vi.mock('@/services/tauri', () => ({
  flowCommands: {
    list: (...args: unknown[]) => mockList(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
    activate: (...args: unknown[]) => mockActivate(...args),
    deactivate: (...args: unknown[]) => mockDeactivate(...args),
  },
}))

const { useFlowStore } = await import('../flowStore')

const makeFlow = (overrides: Partial<Flow> = {}): Flow => ({
  id: 'flow-1',
  project_id: 'proj-1',
  name: 'Test Flow',
  description: '',
  nodes: [],
  edges: [],
  enabled: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
})

describe('flowStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useFlowStore.setState({
      flows: [],
      activeFlowId: null,
      selectedNodeId: null,
      loading: false,
    })
  })

  describe('load', () => {
    it('fetches flows for a project', async () => {
      const flows = [makeFlow()]
      mockList.mockResolvedValue(flows)

      await useFlowStore.getState().load('proj-1')

      expect(mockList).toHaveBeenCalledWith('proj-1')
      expect(useFlowStore.getState().flows).toEqual(flows)
      expect(useFlowStore.getState().loading).toBe(false)
    })

    it('sets loading false on error', async () => {
      mockList.mockRejectedValue(new Error('fail'))

      await useFlowStore.getState().load('proj-1')

      expect(useFlowStore.getState().loading).toBe(false)
    })
  })

  describe('create', () => {
    it('appends new flow to list', async () => {
      const newFlow = makeFlow({ id: 'flow-new' })
      mockCreate.mockResolvedValue(newFlow)

      const result = await useFlowStore.getState().create({
        project_id: 'proj-1',
        name: 'New Flow',
        description: '',
        nodes: [],
        edges: [],
      })

      expect(result.id).toBe('flow-new')
      expect(useFlowStore.getState().flows).toHaveLength(1)
    })
  })

  describe('update', () => {
    it('replaces flow in list', async () => {
      const original = makeFlow()
      useFlowStore.setState({ flows: [original] })
      const updated = makeFlow({ name: 'Updated' })
      mockUpdate.mockResolvedValue(updated)

      await useFlowStore.getState().update('flow-1', { name: 'Updated' })

      expect(useFlowStore.getState().flows[0].name).toBe('Updated')
    })
  })

  describe('delete', () => {
    it('removes flow and clears active if deleted', async () => {
      mockDelete.mockResolvedValue(undefined)
      useFlowStore.setState({ flows: [makeFlow()], activeFlowId: 'flow-1' })

      await useFlowStore.getState().delete('flow-1')

      expect(useFlowStore.getState().flows).toEqual([])
      expect(useFlowStore.getState().activeFlowId).toBeNull()
    })
  })

  describe('toggleEnabled', () => {
    it('activates a disabled flow', async () => {
      const flow = makeFlow({ enabled: false })
      useFlowStore.setState({ flows: [flow] })
      mockActivate.mockResolvedValue({ ...flow, enabled: true })

      await useFlowStore.getState().toggleEnabled('flow-1')

      expect(mockActivate).toHaveBeenCalledWith('flow-1')
      expect(useFlowStore.getState().flows[0].enabled).toBe(true)
    })

    it('deactivates an enabled flow', async () => {
      const flow = makeFlow({ enabled: true })
      useFlowStore.setState({ flows: [flow] })
      mockDeactivate.mockResolvedValue({ ...flow, enabled: false })

      await useFlowStore.getState().toggleEnabled('flow-1')

      expect(mockDeactivate).toHaveBeenCalledWith('flow-1')
      expect(useFlowStore.getState().flows[0].enabled).toBe(false)
    })
  })

  describe('setActive', () => {
    it('sets active flow id', () => {
      useFlowStore.getState().setActive('flow-1')
      expect(useFlowStore.getState().activeFlowId).toBe('flow-1')
    })

    it('clears active flow id', () => {
      useFlowStore.setState({ activeFlowId: 'flow-1' })
      useFlowStore.getState().setActive(null)
      expect(useFlowStore.getState().activeFlowId).toBeNull()
    })
  })

  describe('selectedNodeId', () => {
    it('starts with selectedNodeId as null', () => {
      expect(useFlowStore.getState().selectedNodeId).toBe(null)
    })

    it('sets selectedNodeId', () => {
      useFlowStore.getState().setSelectedNode('node-1')
      expect(useFlowStore.getState().selectedNodeId).toBe('node-1')
    })

    it('clears selectedNodeId', () => {
      useFlowStore.getState().setSelectedNode('node-1')
      useFlowStore.getState().setSelectedNode(null)
      expect(useFlowStore.getState().selectedNodeId).toBe(null)
    })

    it('resets selectedNodeId when active flow changes', () => {
      useFlowStore.getState().setSelectedNode('node-1')
      useFlowStore.getState().setActive('flow-2')
      expect(useFlowStore.getState().selectedNodeId).toBe(null)
    })
  })
})
