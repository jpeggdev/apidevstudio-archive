import type { TerminalCommand } from '../useTerminalCommands';
import { useFeedStore } from '@/shared/stores';

export const feedCommand: TerminalCommand = {
  name: 'feed',
  description: 'Show recent N requests (default 10)',
  usage: 'feed [count]',
  execute: async (args) => {
    const count = args[0] ? parseInt(args[0], 10) : 10;
    if (isNaN(count) || count < 1) {
      return [{ id: '', timestamp: 0, type: 'error', text: 'Usage: feed [count] — count must be a positive number' }];
    }

    const { requests } = useFeedStore.getState();
    const recent = requests.slice(0, count);

    if (recent.length === 0) {
      return [{ id: '', timestamp: 0, type: 'info', text: 'No requests in feed.' }];
    }

    const header = {
      id: '', timestamp: 0, type: 'info' as const,
      text: `Showing ${recent.length} of ${requests.length} requests:`,
    };

    const rows = recent.map((r) => ({
      id: '', timestamp: 0, type: 'output' as const,
      text: `  ${r.method.padEnd(7)} ${r.status_code}  ${r.path}  ${r.duration != null ? r.duration + 'ms' : ''}`,
    }));

    return [header, ...rows];
  },
};
