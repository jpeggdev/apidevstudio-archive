import { create } from 'zustand';
import { serverCommands } from '@/services/tauri';

interface ServerState {
  isRunning: boolean;
  port: number | null;
  httpsEnabled: boolean;
  starting: boolean;
  start: (projectId: string) => Promise<void>;
  stop: (projectId: string) => Promise<void>;
  checkStatus: (projectId: string) => Promise<void>;
  setStatus: (status: { isRunning: boolean; port?: number; httpsEnabled?: boolean }) => void;
}

export const useServerStore = create<ServerState>((set) => ({
  isRunning: false,
  port: null,
  httpsEnabled: false,
  starting: false,
  start: async (projectId) => {
    set({ starting: true });
    try {
      const result = await serverCommands.start(projectId);
      set({ isRunning: true, port: result.port, httpsEnabled: result.https, starting: false });
    } catch (err) {
      set({ starting: false });
      throw err;
    }
  },
  stop: async (projectId) => {
    await serverCommands.stop(projectId);
    set({ isRunning: false, port: null, httpsEnabled: false });
  },
  checkStatus: async (projectId) => {
    const running = await serverCommands.isRunning(projectId);
    set({ isRunning: running });
  },
  setStatus: (status) => {
    set({
      isRunning: status.isRunning,
      ...(status.port !== undefined && { port: status.port }),
      ...(status.httpsEnabled !== undefined && { httpsEnabled: status.httpsEnabled }),
    });
  },
}));
