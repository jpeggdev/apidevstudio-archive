import { create } from 'zustand'
import { licenseCommands } from '@/services/tauri'
import type { ProFeature } from '@/shared/types'

interface LicenseState {
  tier: 'free' | 'pro'
  machineId: string | null
  limits: { maxProjects: number | null; maxEndpoints: number | null; maxRequests: number | null }
  loading: boolean
  load: () => Promise<void>
  activateKey: (key: string) => Promise<string>
  activateEmail: (email: string) => Promise<string>
  clear: () => Promise<void>
  canUse: (feature: ProFeature) => boolean
}

export const useLicenseStore = create<LicenseState>((set, get) => ({
  tier: 'free',
  machineId: null,
  limits: { maxProjects: 3, maxEndpoints: 10, maxRequests: 500 },
  loading: false,

  load: async () => {
    set({ loading: true })
    try {
      const info = await licenseCommands.getInfo()
      const machineId = await licenseCommands.getMachineId()
      set({
        tier: info.status === 'pro' ? 'pro' : 'free',
        machineId,
        limits: {
          maxProjects: info.limits.max_projects,
          maxEndpoints: info.limits.max_endpoints,
          maxRequests: info.limits.max_requests,
        },
        loading: false,
      })
    } catch (e) {
      console.error('Failed to load license:', e)
      set({ loading: false })
    }
  },

  activateKey: async (key) => {
    const result = await licenseCommands.activateKey(key)
    await get().load()
    return result.message ?? 'Activated'
  },

  activateEmail: async (email) => {
    const result = await licenseCommands.activateEmail(email)
    await get().load()
    return result.message ?? 'Activated'
  },

  clear: async () => {
    await licenseCommands.clear()
    await get().load()
  },

  canUse: (feature) => {
    return get().tier === 'pro'
  },
}))
