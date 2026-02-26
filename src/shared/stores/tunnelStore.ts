import { create } from 'zustand'
import { tunnelCommands } from '@/services/tauri'
import type { TunnelProvider } from '@/services/tauri/tunnel'

interface TunnelState {
  isRunning: boolean
  publicUrl: string | null
  provider: TunnelProvider | null
  availableProviders: TunnelProvider[]
  loading: boolean
  start: (projectId: string, port: number, provider: TunnelProvider) => Promise<void>
  stop: (projectId: string) => Promise<void>
  checkStatus: (projectId: string) => Promise<void>
  detectProviders: () => Promise<void>
  setStatus: (status: { running: boolean; url?: string; provider?: TunnelProvider }) => void
}

export const useTunnelStore = create<TunnelState>((set) => ({
  isRunning: false,
  publicUrl: null,
  provider: null,
  availableProviders: [],
  loading: false,

  start: async (projectId, port, provider) => {
    set({ loading: true })
    try {
      const info = await tunnelCommands.start(projectId, port, provider)
      set({
        isRunning: true,
        publicUrl: info.public_url,
        provider: info.provider,
        loading: false,
      })
    } catch (e) {
      console.error('Failed to start tunnel:', e)
      set({ loading: false })
    }
  },

  stop: async (projectId) => {
    set({ loading: true })
    try {
      await tunnelCommands.stop(projectId)
      set({ isRunning: false, publicUrl: null, provider: null, loading: false })
    } catch (e) {
      console.error('Failed to stop tunnel:', e)
      set({ loading: false })
    }
  },

  checkStatus: async (projectId) => {
    try {
      const info = await tunnelCommands.getStatus(projectId)
      if (info) {
        set({ isRunning: true, publicUrl: info.public_url, provider: info.provider })
      } else {
        set({ isRunning: false, publicUrl: null, provider: null })
      }
    } catch {
      // Tunnel not available
    }
  },

  detectProviders: async () => {
    try {
      const detected = await tunnelCommands.detectBinaries()
      const providers: TunnelProvider[] = []
      if (detected.cloudflared) providers.push('cloudflared')
      if (detected.ngrok) providers.push('ngrok')
      if (detected.localtunnel) providers.push('localtunnel')
      set({ availableProviders: providers })
    } catch {
      // Detection failed
    }
  },

  setStatus: (status) => {
    set({
      isRunning: status.running,
      publicUrl: status.url ?? null,
      provider: status.provider ?? null,
    })
  },
}))
