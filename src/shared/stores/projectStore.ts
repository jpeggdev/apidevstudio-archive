import { create } from 'zustand'
import { projectCommands } from '@/services/tauri'
import type { Project } from '@/shared/types'
import type { UpdateProjectData } from '@/services/tauri/projects'

const ACTIVE_PROJECT_KEY = 'apidevstudio-active-project'

interface ProjectState {
  projects: Project[]
  activeProject: Project | null
  loading: boolean
  load: () => Promise<void>
  setActive: (id: string) => void
  create: (name: string, port: number) => Promise<Project>
  update: (id: string, data: UpdateProjectData) => Promise<void>
  remove: (id: string) => Promise<void>
  duplicate: (sourceId: string, newName: string) => Promise<Project>
  archive: (id: string) => Promise<void>
  unarchive: (id: string) => Promise<void>
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  activeProject: null,
  loading: false,

  load: async () => {
    set({ loading: true })
    try {
      const projects = await projectCommands.list()
      const current = get().activeProject
      const savedId = current?.id ?? localStorage.getItem(ACTIVE_PROJECT_KEY)
      const active = projects.find((p) => p.id === savedId) ?? projects[0] ?? null
      if (active) localStorage.setItem(ACTIVE_PROJECT_KEY, active.id)
      set({ projects, activeProject: active, loading: false })
    } catch (e) {
      console.error('Failed to load projects:', e)
      set({ loading: false })
    }
  },

  setActive: (id) => {
    const project = get().projects.find((p) => p.id === id)
    if (!project) return
    localStorage.setItem(ACTIVE_PROJECT_KEY, id)
    set({ activeProject: project })
  },

  create: async (name, port) => {
    const project = await projectCommands.create(name, port)
    await get().load()
    set({ activeProject: get().projects.find((p) => p.id === project.id) ?? project })
    localStorage.setItem(ACTIVE_PROJECT_KEY, project.id)
    return project
  },

  update: async (id, data) => {
    await projectCommands.update(id, data)
    await get().load()
  },

  remove: async (id) => {
    await projectCommands.delete(id)
    await get().load()
  },

  duplicate: async (sourceId, newName) => {
    const project = await projectCommands.duplicate(sourceId, newName)
    await get().load()
    set({ activeProject: get().projects.find((p) => p.id === project.id) ?? project })
    localStorage.setItem(ACTIVE_PROJECT_KEY, project.id)
    return project
  },

  archive: async (id) => {
    await projectCommands.archive(id)
    const wasActive = get().activeProject?.id === id
    await get().load()
    if (wasActive) {
      const first = get().projects.find((p) => !p.archived)
      if (first) {
        localStorage.setItem(ACTIVE_PROJECT_KEY, first.id)
        set({ activeProject: first })
      } else {
        localStorage.removeItem(ACTIVE_PROJECT_KEY)
        set({ activeProject: null })
      }
    }
  },

  unarchive: async (id) => {
    await projectCommands.unarchive(id)
    await get().load()
  },
}))
