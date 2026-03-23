import { invoke } from './invoke';
import type { McpStatus } from '@/shared/types';

export interface McpStartConfig {
  port: number;
  logging_mode: 'off' | 'rolling' | 'persist';
}

export interface McpLogResult {
  type: 'success' | 'error';
  summary?: string;
  code?: number;
  message?: string;
}

export interface McpLogEntry {
  id: string;
  timestamp: string;
  client_id: string | null;
  tool: string;
  params: Record<string, unknown> | null;
  result: McpLogResult;
  duration_ms: number;
}

export const mcpCommands = {
  start: (config: McpStartConfig) =>
    invoke<McpStatus>('start_mcp_server', { config }),

  stop: () =>
    invoke<void>('stop_mcp_server'),

  getStatus: () =>
    invoke<McpStatus>('get_mcp_status'),

  getLogs: (limit?: number) =>
    invoke<McpLogEntry[]>('get_mcp_logs', { limit }),

  clearLogs: () =>
    invoke<void>('clear_mcp_logs'),

  isRunning: () =>
    invoke<boolean>('is_mcp_running'),
};
