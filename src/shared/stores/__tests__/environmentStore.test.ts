import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Environment } from '@/shared/types'

const mockList = vi.fn()
const mockGetActive = vi.fn()
const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockDelete = vi.fn()
const mockSetActive = vi.fn()
const mockDuplicate = vi.fn()

vi.mock('@/services/tauri', () => ({
  environmentCommands: {
    list: (...args: unknown[]) => mockList(...args),
    getActive: (...args: unknown[]) => mockGetActive(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
    setActive: (...args: unknown[]) => mockSetActive(...args),
    duplicate: (...args: unknown[]) => mockDuplicate(...args),
  },
}))

const { useEnvironmentStore } = await import('../environmentStore')

const globalEnv: Environment = {
  id: 'env-global',
  project_id: null,
  name: 'Global',
  variables: [
    { key: 'API_URL', value: 'https://api.example.com', is_secret: false, enabled: true },
    { key: 'DISABLED_VAR', value: 'nope', is_secret: false, enabled: false },
  ],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const projectEnv: Environment = {
  id: 'env-staging',
  project_id: 'proj-1',
  name: 'Staging',
  variables: [
    { key: 'API_URL', value: 'https://staging.example.com', is_secret: false, enabled: true },
    { key: 'SECRET', value: 'abc123', is_secret: true, enabled: true },
  ],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('environmentStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useEnvironmentStore.setState({
      environments: [],
      activeEnvironmentId: null,
      loading: false,
    })
  })

  describe('load', () => {
    it('loads environments and active env', async () => {
      mockList.mockResolvedValue([globalEnv, projectEnv])
      mockGetActive.mockResolvedValue(projectEnv)

      await useEnvironmentStore.getState().load('proj-1')

      expect(useEnvironmentStore.getState().environments).toHaveLength(2)
      expect(useEnvironmentStore.getState().activeEnvironmentId).toBe('env-staging')
    })

    it('handles no active environment', async () => {
      mockList.mockResolvedValue([globalEnv])
      mockGetActive.mockResolvedValue(null)

      await useEnvironmentStore.getState().load('proj-1')

      expect(useEnvironmentStore.getState().activeEnvironmentId).toBeNull()
    })
  })

  describe('getResolvedVariables', () => {
    it('merges global and active env, active overrides', () => {
      useEnvironmentStore.setState({
        environments: [globalEnv, projectEnv],
        activeEnvironmentId: 'env-staging',
      })

      const vars = useEnvironmentStore.getState().getResolvedVariables()

      expect(vars['API_URL']).toBe('https://staging.example.com')
      expect(vars['SECRET']).toBe('abc123')
      expect(vars['DISABLED_VAR']).toBeUndefined()
    })

    it('returns only global vars when no active env', () => {
      useEnvironmentStore.setState({
        environments: [globalEnv],
        activeEnvironmentId: null,
      })

      const vars = useEnvironmentStore.getState().getResolvedVariables()

      expect(vars['API_URL']).toBe('https://api.example.com')
    })
  })

  describe('create', () => {
    it('adds new environment to state', async () => {
      const newEnv = { ...projectEnv, id: 'env-new', name: 'New Env' }
      mockCreate.mockResolvedValue(newEnv)

      await useEnvironmentStore.getState().create({
        project_id: 'proj-1',
        name: 'New Env',
        variables: [],
      })

      expect(useEnvironmentStore.getState().environments).toHaveLength(1)
    })
  })

  describe('delete', () => {
    it('removes environment and clears active if deleted', async () => {
      mockDelete.mockResolvedValue(undefined)
      useEnvironmentStore.setState({
        environments: [projectEnv],
        activeEnvironmentId: 'env-staging',
      })

      await useEnvironmentStore.getState().delete('env-staging')

      expect(useEnvironmentStore.getState().environments).toHaveLength(0)
      expect(useEnvironmentStore.getState().activeEnvironmentId).toBeNull()
    })
  })
})
