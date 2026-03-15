import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Project } from '@/shared/types'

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

const mockProject2: Project = {
  ...mockProject,
  id: 'proj-2',
  name: 'Second Project',
  port: 3001,
}

const mockList = vi.fn()
const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockDelete = vi.fn()
const mockDuplicate = vi.fn()
const mockArchive = vi.fn()
const mockUnarchive = vi.fn()

vi.mock('@/services/tauri', () => ({
  projectCommands: {
    list: (...args: unknown[]) => mockList(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
    duplicate: (...args: unknown[]) => mockDuplicate(...args),
    archive: (...args: unknown[]) => mockArchive(...args),
    unarchive: (...args: unknown[]) => mockUnarchive(...args),
  },
}))

// Import after mock setup
const { useProjectStore } = await import('../projectStore')

describe('projectStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useProjectStore.setState({
      projects: [],
      activeProject: null,
      loading: false,
    })
    localStorage.clear()
  })

  describe('load', () => {
    it('fetches projects and sets them in state', async () => {
      mockList.mockResolvedValue([mockProject, mockProject2])

      await useProjectStore.getState().load()

      expect(mockList).toHaveBeenCalledOnce()
      expect(useProjectStore.getState().projects).toEqual([mockProject, mockProject2])
      expect(useProjectStore.getState().loading).toBe(false)
    })

    it('auto-selects first project when none is active', async () => {
      mockList.mockResolvedValue([mockProject, mockProject2])

      await useProjectStore.getState().load()

      expect(useProjectStore.getState().activeProject).toEqual(mockProject)
    })

    it('restores last active project from localStorage', async () => {
      localStorage.setItem('apidevstudio-active-project', 'proj-2')
      mockList.mockResolvedValue([mockProject, mockProject2])

      await useProjectStore.getState().load()

      expect(useProjectStore.getState().activeProject).toEqual(mockProject2)
    })

    it('falls back to first project when saved id not found', async () => {
      localStorage.setItem('apidevstudio-active-project', 'nonexistent')
      mockList.mockResolvedValue([mockProject, mockProject2])

      await useProjectStore.getState().load()

      expect(useProjectStore.getState().activeProject).toEqual(mockProject)
    })

    it('sets activeProject to null when no projects exist', async () => {
      mockList.mockResolvedValue([])

      await useProjectStore.getState().load()

      expect(useProjectStore.getState().activeProject).toBeNull()
      expect(useProjectStore.getState().projects).toEqual([])
    })

    it('sets loading false on error', async () => {
      mockList.mockRejectedValue(new Error('network'))

      await useProjectStore.getState().load()

      expect(useProjectStore.getState().projects).toEqual([])
      expect(useProjectStore.getState().loading).toBe(false)
    })

    it('preserves active project across reloads if still in list', async () => {
      useProjectStore.setState({ activeProject: mockProject2 })
      mockList.mockResolvedValue([mockProject, mockProject2])

      await useProjectStore.getState().load()

      expect(useProjectStore.getState().activeProject).toEqual(mockProject2)
    })
  })

  describe('setActive', () => {
    it('sets active project by id', () => {
      useProjectStore.setState({ projects: [mockProject, mockProject2] })

      useProjectStore.getState().setActive('proj-2')

      expect(useProjectStore.getState().activeProject).toEqual(mockProject2)
    })

    it('persists active project id to localStorage', () => {
      useProjectStore.setState({ projects: [mockProject, mockProject2] })

      useProjectStore.getState().setActive('proj-2')

      expect(localStorage.getItem('apidevstudio-active-project')).toBe('proj-2')
    })

    it('does nothing for unknown id', () => {
      useProjectStore.setState({
        projects: [mockProject],
        activeProject: mockProject,
      })

      useProjectStore.getState().setActive('nonexistent')

      expect(useProjectStore.getState().activeProject).toEqual(mockProject)
    })
  })

  describe('create', () => {
    it('creates project, reloads list, and selects it', async () => {
      const newProject = { ...mockProject, id: 'proj-new', name: 'New', port: 4000 }
      mockCreate.mockResolvedValue(newProject)
      mockList.mockResolvedValue([mockProject, newProject])

      await useProjectStore.getState().create('New', 4000)

      expect(mockCreate).toHaveBeenCalledWith('New', 4000)
      expect(mockList).toHaveBeenCalledOnce()
      expect(useProjectStore.getState().activeProject).toEqual(newProject)
    })

    it('throws on create failure', async () => {
      mockCreate.mockRejectedValue(new Error('port in use'))

      await expect(useProjectStore.getState().create('Bad', 3000))
        .rejects.toThrow('port in use')
    })
  })

  describe('update', () => {
    it('updates project and reloads list', async () => {
      const updated = { ...mockProject, name: 'Renamed' }
      mockUpdate.mockResolvedValue(updated)
      mockList.mockResolvedValue([updated, mockProject2])
      useProjectStore.setState({
        projects: [mockProject, mockProject2],
        activeProject: mockProject,
      })

      await useProjectStore.getState().update('proj-1', { name: 'Renamed' })

      expect(mockUpdate).toHaveBeenCalledWith('proj-1', { name: 'Renamed' })
      expect(mockList).toHaveBeenCalledOnce()
    })

    it('refreshes activeProject when the active project is updated', async () => {
      const updated = { ...mockProject, name: 'Renamed' }
      mockUpdate.mockResolvedValue(updated)
      mockList.mockResolvedValue([updated, mockProject2])
      useProjectStore.setState({
        projects: [mockProject, mockProject2],
        activeProject: mockProject,
      })

      await useProjectStore.getState().update('proj-1', { name: 'Renamed' })

      expect(useProjectStore.getState().activeProject).toEqual(updated)
    })
  })

  describe('remove', () => {
    it('deletes project and reloads list', async () => {
      mockDelete.mockResolvedValue(undefined)
      mockList.mockResolvedValue([mockProject2])
      useProjectStore.setState({
        projects: [mockProject, mockProject2],
        activeProject: mockProject2,
      })

      await useProjectStore.getState().remove('proj-1')

      expect(mockDelete).toHaveBeenCalledWith('proj-1')
      expect(mockList).toHaveBeenCalledOnce()
    })

    it('selects first remaining project when active is deleted', async () => {
      mockDelete.mockResolvedValue(undefined)
      mockList.mockResolvedValue([mockProject2])
      useProjectStore.setState({
        projects: [mockProject, mockProject2],
        activeProject: mockProject,
      })

      await useProjectStore.getState().remove('proj-1')

      expect(useProjectStore.getState().activeProject).toEqual(mockProject2)
    })

    it('sets activeProject to null when last project is deleted', async () => {
      mockDelete.mockResolvedValue(undefined)
      mockList.mockResolvedValue([])
      useProjectStore.setState({
        projects: [mockProject],
        activeProject: mockProject,
      })

      await useProjectStore.getState().remove('proj-1')

      expect(useProjectStore.getState().activeProject).toBeNull()
    })
  })

  describe('duplicate', () => {
    it('duplicates project, reloads list, and selects the copy', async () => {
      const duplicated = { ...mockProject, id: 'proj-dup', name: 'Test Project (Copy)' }
      mockDuplicate.mockResolvedValue(duplicated)
      mockList.mockResolvedValue([mockProject, duplicated])

      const result = await useProjectStore.getState().duplicate('proj-1', 'Test Project (Copy)')

      expect(mockDuplicate).toHaveBeenCalledWith('proj-1', 'Test Project (Copy)')
      expect(mockList).toHaveBeenCalledOnce()
      expect(useProjectStore.getState().activeProject).toEqual(duplicated)
      expect(localStorage.getItem('apidevstudio-active-project')).toBe('proj-dup')
      expect(result).toEqual(duplicated)
    })
  })

  describe('archive', () => {
    it('archives project and switches active when archived project was active', async () => {
      mockArchive.mockResolvedValue(undefined)
      const archivedProject = { ...mockProject, archived: true }
      mockList.mockResolvedValue([archivedProject, mockProject2])
      useProjectStore.setState({
        projects: [mockProject, mockProject2],
        activeProject: mockProject,
      })

      await useProjectStore.getState().archive('proj-1')

      expect(mockArchive).toHaveBeenCalledWith('proj-1')
      expect(useProjectStore.getState().activeProject).toEqual(mockProject2)
      expect(localStorage.getItem('apidevstudio-active-project')).toBe('proj-2')
    })

    it('sets activeProject to null when all projects are archived', async () => {
      mockArchive.mockResolvedValue(undefined)
      const archivedProject = { ...mockProject, archived: true }
      mockList.mockResolvedValue([archivedProject])
      useProjectStore.setState({
        projects: [mockProject],
        activeProject: mockProject,
      })

      await useProjectStore.getState().archive('proj-1')

      expect(useProjectStore.getState().activeProject).toBeNull()
      expect(localStorage.getItem('apidevstudio-active-project')).toBeNull()
    })

    it('does not change active project when archiving a non-active project', async () => {
      mockArchive.mockResolvedValue(undefined)
      const archivedProject2 = { ...mockProject2, archived: true }
      mockList.mockResolvedValue([mockProject, archivedProject2])
      useProjectStore.setState({
        projects: [mockProject, mockProject2],
        activeProject: mockProject,
      })

      await useProjectStore.getState().archive('proj-2')

      expect(useProjectStore.getState().activeProject).toEqual(mockProject)
    })
  })

  describe('unarchive', () => {
    it('unarchives project and reloads list', async () => {
      const archivedProject = { ...mockProject, archived: true }
      mockUnarchive.mockResolvedValue(undefined)
      mockList.mockResolvedValue([mockProject, mockProject2])
      useProjectStore.setState({
        projects: [archivedProject, mockProject2],
        activeProject: mockProject2,
      })

      await useProjectStore.getState().unarchive('proj-1')

      expect(mockUnarchive).toHaveBeenCalledWith('proj-1')
      expect(mockList).toHaveBeenCalledOnce()
    })
  })
})
