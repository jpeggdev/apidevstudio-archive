import { create } from 'zustand'
import { environmentCommands } from '@/services/tauri'
import type { Environment, EnvironmentVariable } from '@/shared/types'
import type { NewEnvironment, UpdateEnvironmentData } from '@/services/tauri/environments'

interface EnvironmentState {
  environments: Environment[]
  activeEnvironmentId: string | null
  selectedEnvironmentId: string | null
  loading: boolean
  load: (projectId?: string | null) => Promise<void>
  create: (data: NewEnvironment) => Promise<Environment>
  update: (id: string, data: UpdateEnvironmentData) => Promise<void>
  delete: (id: string) => Promise<void>
  setActive: (projectId: string, environmentId: string | null) => Promise<void>
  selectEnvironment: (id: string | null) => void
  duplicate: (id: string, newName: string) => Promise<Environment>
  getResolvedVariables: () => Record<string, string>
}

export const useEnvironmentStore = create<EnvironmentState>((set, get) => ({
  environments: [],
  activeEnvironmentId: null,
  selectedEnvironmentId: null,
  loading: false,

  load: async (projectId) => {
    set({ loading: true })
    try {
      const environments = await environmentCommands.list(projectId)
      // Also try to get the active environment if we have a project
      let activeId: string | null = null
      if (projectId) {
        const active = await environmentCommands.getActive(projectId)
        activeId = active?.id ?? null
      }
      set({ environments, activeEnvironmentId: activeId, loading: false })
    } catch (e) {
      console.error('Failed to load environments:', e)
      set({ loading: false })
    }
  },

  create: async (data) => {
    const env = await environmentCommands.create(data)
    set((s) => ({ environments: [...s.environments, env] }))
    return env
  },

  update: async (id, data) => {
    const updated = await environmentCommands.update(id, data)
    set((s) => ({
      environments: s.environments.map((e) => (e.id === id ? updated : e)),
    }))
  },

  delete: async (id) => {
    await environmentCommands.delete(id)
    set((s) => ({
      environments: s.environments.filter((e) => e.id !== id),
      activeEnvironmentId: s.activeEnvironmentId === id ? null : s.activeEnvironmentId,
      selectedEnvironmentId: s.selectedEnvironmentId === id ? null : s.selectedEnvironmentId,
    }))
  },

  setActive: async (projectId, environmentId) => {
    await environmentCommands.setActive(projectId, environmentId)
    set({ activeEnvironmentId: environmentId })
  },

  selectEnvironment: (id) => {
    set({ selectedEnvironmentId: id })
  },

  duplicate: async (id, newName) => {
    const env = await environmentCommands.duplicate(id, newName)
    set((s) => ({ environments: [...s.environments, env] }))
    return env
  },

  getResolvedVariables: () => {
    const { environments, activeEnvironmentId } = get()
    const result: Record<string, string> = {}

    // Global environments (project_id === null) first
    for (const env of environments) {
      if (env.project_id !== null) continue
      for (const v of env.variables) {
        if (v.enabled) result[v.key] = v.value
      }
    }

    // Active environment overrides
    if (activeEnvironmentId) {
      const active = environments.find((e) => e.id === activeEnvironmentId)
      if (active) {
        for (const v of active.variables) {
          if (v.enabled) result[v.key] = v.value
        }
      }
    }

    return result
  },
}))
