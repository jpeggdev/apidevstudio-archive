import type { TerminalCommand } from '../useTerminalCommands';

export const tunnelCommand: TerminalCommand = {
  name: 'tunnel',
  description: 'Tunnel management',
  usage: 'tunnel start|stop|status',
  execute: async (args) => {
    const sub = args[0];

    switch (sub) {
      case 'start':
        return [{ id: '', timestamp: 0, type: 'info', text: 'Tunnel start will be wired when store integration is complete.' }];
      case 'stop':
        return [{ id: '', timestamp: 0, type: 'info', text: 'Tunnel stop will be wired when store integration is complete.' }];
      case 'status':
        return [{ id: '', timestamp: 0, type: 'info', text: 'Tunnel status will be shown when store integration is complete.' }];
      default:
        return [{ id: '', timestamp: 0, type: 'error', text: 'Usage: tunnel start|stop|status' }];
    }
  },
};
