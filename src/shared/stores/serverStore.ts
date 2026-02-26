import { create } from 'zustand'
import { serverCommands } from '@/services/tauri'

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
