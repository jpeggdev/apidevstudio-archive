import { create } from 'zustand';
import { mcpCommands } from '@/services/tauri';
import type { McpStartConfig, LogEntry } from '@/services/tauri/mcp';

interface McpState {
  isRunning: boolean;
  port: number;
  logs: LogEntry[];
  loading: boolean;
  start: (config: McpStartConfig) => Promise<void>;
  stop: () => Promise<void>;
  checkStatus: () => Promise<void>;
  loadLogs: (limit?: number) => Promise<void>;
  clearLogs: () => Promise<void>;
  addLog: (entry: LogEntry) => void;
}

export const useMcpStore = create<McpState>((set) => ({
  isRunning: false,
  port: 3100,
  logs: [],
  loading: false,
  start: async (config) => {
    set({ loading: true });
    try {
      const status = await mcpCommands.start(config);
      set({ isRunning: status.is_running, port: status.port, loading: false });
    } catch {
      set({ loading: false });
    }
  },
  stop: async () => {
    await mcpCommands.stop();
    set({ isRunning: false });
  },
  checkStatus: async () => {
    const status = await mcpCommands.getStatus();
    set({ isRunning: status.is_running, port: status.port });
  },
  loadLogs: async (limit) => {
    const logs = await mcpCommands.getLogs(limit);
    set({ logs });
  },
  clearLogs: async () => {
    await mcpCommands.clearLogs();
    set({ logs: [] });
  },
  addLog: (entry) => {
    set((state) => ({ logs: [...state.logs, entry] }));
  },
}));
