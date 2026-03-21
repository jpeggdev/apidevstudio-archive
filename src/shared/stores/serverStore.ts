import { create } from 'zustand'
import { serverCommands, projectCommands } from '@/services/tauri'
import { useProjectStore } from './projectStore'

/** Update a project's is_running flag in both the backend and the local project store */
function syncProjectRunning(projectId: string, running: boolean) {
  projectCommands.updateRunningStatus(projectId, running).catch(() => {})
  // Update project store in-memory so sidebar dots reflect immediately
  const store = useProjectStore.getState()
  const updated = store.projects.map((p) =>
    p.id === projectId ? { ...p, is_running: running } : p
  )
  useProjectStore.setState({ projects: updated })
  if (store.activeProject?.id === projectId) {
    useProjectStore.setState({ activeProject: { ...store.activeProject, is_running: running } })
  }
}

interface ServerState {
  isRunning: boolean
  port: number | null
  https: boolean
  starting: boolean
  stopping: boolean
  start: (projectId: string) => Promise<void>
  stop: (projectId: string) => Promise<void>
  checkStatus: (projectId: string) => Promise<void>
  setStatus: (status: { running: boolean; port?: number; https?: boolean }) => void
}

export const useServerStore = create<ServerState>((set, get) => ({
  isRunning: false,
  port: null,
  https: false,
  starting: false,
  stopping: false,

  start: async (projectId) => {
    if (get().starting || get().isRunning) return
    set({ starting: true })
    try {
      const result = await serverCommands.start(projectId)
      set({
        isRunning: true,
        port: result.port,
        https: result.https,
        starting: false,
      })
      syncProjectRunning(projectId, true)
    } catch (e) {
      console.error('Failed to start server:', e)
      set({ starting: false })
    }
  },

  stop: async (projectId) => {
    if (get().stopping || !get().isRunning) return
    set({ stopping: true })
    try {
      await serverCommands.stop(projectId)
      set({
        isRunning: false,
        port: null,
        https: false,
        stopping: false,
      })
      syncProjectRunning(projectId, false)
    } catch (e) {
      console.error('Failed to stop server:', e)
      set({ stopping: false })
    }
  },

  checkStatus: async (projectId) => {
    try {
      const running = await serverCommands.isRunning(projectId)
      set({ isRunning: running })
    } catch (e) {
      console.error('Failed to check server status:', e)
    }
  },

  setStatus: (status) => {
    set({
      isRunning: status.running,
      port: status.port ?? (status.running ? get().port : null),
      https: status.https ?? get().https,
      starting: false,
      stopping: false,
    })
  },
}))
