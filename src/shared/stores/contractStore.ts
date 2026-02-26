import { create } from 'zustand'
import { contractCommands } from '@/services/tauri'
import type { ContractSummary, DriftStatus } from '@/services/tauri/contracts'

interface ContractState {
  summary: ContractSummary | null
  drift: DriftStatus | null
  loading: boolean
  loadStatus: (projectId: string) => Promise<void>
  checkDrift: (projectId: string) => Promise<void>
  setSpec: (projectId: string, specPath: string | null) => Promise<void>
}

export const useContractStore = create<ContractState>((set) => ({
  summary: null,
  drift: null,
  loading: false,

  loadStatus: async (projectId) => {
    set({ loading: true })
    try {
      const summary = await contractCommands.getStatus(projectId)
      set({ summary, loading: false })
    } catch (e) {
      console.error('Failed to load contract status:', e)
      set({ loading: false })
    }
  },

  checkDrift: async (projectId) => {
    try {
      const drift = await contractCommands.checkDrift(projectId)
      set({ drift })
    } catch {
      // Drift check not available
    }
  },

  setSpec: async (projectId, specPath) => {
    await contractCommands.setSpec(projectId, specPath)
    // Reload status after setting spec
    const summary = await contractCommands.getStatus(projectId)
    set({ summary })
  },
}))
