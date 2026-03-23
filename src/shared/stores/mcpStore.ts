import { create } from 'zustand'
import { mcpCommands } from '@/services/tauri'
import type { McpLogEntry } from '@/services/tauri/mcp'

interface McpState {
  isRunning: boolean
  port: number
  logs: McpLogEntry[]
  selectedLogId: string | null
  loading: boolean
  start: (port: number) => Promise<void>
  stop: () => Promise<void>
  checkStatus: () => Promise<void>
  loadLogs: (limit?: number) => Promise<void>
  addLog: (entry: McpLogEntry) => void
  selectLog: (id: string | null) => void
  clearLogs: () => Promise<void>
  setStatus: (running: boolean, port?: number) => void
}

export const useMcpStore = create<McpState>((set) => ({
  isRunning: false,
  port: 3100,
  logs: [],
  selectedLogId: null,
  loading: false,

  start: async (port) => {
    set({ loading: true })
    try {
      const status = await mcpCommands.start({ port, logging_mode: 'rolling' })
      set({ isRunning: status.is_running, port: status.port, loading: false })
    } catch (e) {
      console.error('Failed to start MCP:', e)
      set({ loading: false })
    }
  },

  stop: async () => {
    set({ loading: true })
    try {
      await mcpCommands.stop()
      set({ isRunning: false, loading: false })
    } catch (e) {
      console.error('Failed to stop MCP:', e)
      set({ loading: false })
    }
  },

  checkStatus: async () => {
    try {
      const status = await mcpCommands.getStatus()
      set({ isRunning: status.is_running, port: status.port })
    } catch {
      // MCP not available
    }
  },

  loadLogs: async (limit = 100) => {
    try {
      const logs = await mcpCommands.getLogs(limit)
      set({ logs })
    } catch {
      // Ignore
    }
  },

  addLog: (entry) => {
    set((s) => ({ logs: [...s.logs, entry] }))
  },

  selectLog: (id) => {
    set({ selectedLogId: id })
  },

  clearLogs: async () => {
    await mcpCommands.clearLogs()
    set({ logs: [], selectedLogId: null })
  },

  setStatus: (running, port) => {
    set((s) => ({ isRunning: running, port: port ?? s.port }))
  },
}))
