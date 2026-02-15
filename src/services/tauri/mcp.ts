import { invoke } from './invoke';
import type { McpStatus } from '@/shared/types';

export interface McpStartConfig {
  port: number;
  logging_mode: 'off' | 'rolling' | 'persist';
}

export interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
}

export const mcpCommands = {
  start: (config: McpStartConfig) =>
    invoke<McpStatus>('start_mcp_server', { config }),

  stop: () =>
    invoke<void>('stop_mcp_server'),

  getStatus: () =>
    invoke<McpStatus>('get_mcp_status'),

  getLogs: (limit?: number) =>
    invoke<LogEntry[]>('get_mcp_logs', { limit }),

  clearLogs: () =>
    invoke<void>('clear_mcp_logs'),

  isRunning: () =>
    invoke<boolean>('is_mcp_running'),
};
