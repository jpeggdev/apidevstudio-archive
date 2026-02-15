import type { TerminalCommand } from '../useTerminalCommands';
import { requestCommands } from '@/services/tauri';

export const inspectCommand: TerminalCommand = {
  name: 'inspect',
  description: 'Show request details',
  usage: 'inspect <id>',
  execute: async (args) => {
    const id = args[0];
    if (!id) {
      return [{ id: '', timestamp: 0, type: 'error', text: 'Usage: inspect <id>' }];
    }

    try {
      const req = await requestCommands.get(id);
      return [
        { id: '', timestamp: 0, type: 'info', text: `--- Request ${req.id} ---` },
        { id: '', timestamp: 0, type: 'output', text: `Method:   ${req.method}` },
        { id: '', timestamp: 0, type: 'output', text: `Path:     ${req.path}` },
        { id: '', timestamp: 0, type: 'output', text: `Status:   ${req.status_code}` },
        { id: '', timestamp: 0, type: 'output', text: `Duration: ${req.duration != null ? req.duration + 'ms' : 'N/A'}` },
        { id: '', timestamp: 0, type: 'output', text: `Time:     ${req.timestamp}` },
        { id: '', timestamp: 0, type: 'output', text: `Headers:  ${Object.keys(req.headers).length} entries` },
        { id: '', timestamp: 0, type: 'output', text: `Body:     ${req.body ? req.body.length + ' bytes' : 'empty'}` },
      ];
    } catch (err) {
      return [{ id: '', timestamp: 0, type: 'error', text: `Failed to inspect request: ${err}` }];
    }
  },
};
