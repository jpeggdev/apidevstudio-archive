import { create } from 'zustand';
import { tunnelCommands } from '@/services/tauri';
import type { TunnelProvider, TunnelInfo, DetectedTunnels } from '@/services/tauri/tunnel';

interface TunnelState {
  info: TunnelInfo | null;
  detected: DetectedTunnels | null;
  loading: boolean;
  starting: boolean;
  detect: () => Promise<void>;
  start: (projectId: string, port: number, provider: TunnelProvider) => Promise<void>;
  stop: (projectId: string) => Promise<void>;
  checkStatus: (projectId: string) => Promise<void>;
}

export const useTunnelStore = create<TunnelState>((set) => ({
  info: null,
  detected: null,
  loading: false,
  starting: false,
  detect: async () => {
    set({ loading: true });
    try {
      const detected = await tunnelCommands.detectBinaries();
      set({ detected, loading: false });
    } catch {
      set({ loading: false });
    }
  },
  start: async (projectId, port, provider) => {
    set({ starting: true });
    try {
      const info = await tunnelCommands.start(projectId, port, provider);
      set({ info, starting: false });
    } catch {
      set({ starting: false });
    }
  },
  stop: async (projectId) => {
    await tunnelCommands.stop(projectId);
    set({ info: null });
  },
  checkStatus: async (projectId) => {
    const info = await tunnelCommands.getStatus(projectId);
    set({ info });
  },
}));
