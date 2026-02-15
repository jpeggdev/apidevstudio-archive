import { invoke } from './invoke';
import type { ServerStartResult } from '@/shared/types';

export const serverCommands = {
  start: (projectId: string) =>
    invoke<ServerStartResult>('start_server', { projectId }),

  stop: (projectId: string) =>
    invoke<void>('stop_server', { projectId }),

  isRunning: (projectId: string) =>
    invoke<boolean>('is_server_running', { projectId }),

  checkPort: (port: number) =>
    invoke<boolean>('check_port_available', { port }),

  findAvailablePort: (startPort: number) =>
    invoke<number>('find_available_port', { startPort }),
};
