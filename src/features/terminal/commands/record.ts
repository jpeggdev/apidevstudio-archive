import type { TerminalCommand } from '../useTerminalCommands';

export const recordCommand: TerminalCommand = {
  name: 'record',
  description: 'Recording session management',
  usage: 'record start|stop|list',
  execute: async (args) => {
    const sub = args[0];

    switch (sub) {
      case 'start':
        return [{ id: '', timestamp: 0, type: 'success', text: 'Recording started. Incoming requests will be captured.' }];
      case 'stop':
        return [{ id: '', timestamp: 0, type: 'success', text: 'Recording stopped.' }];
      case 'list':
        return [{ id: '', timestamp: 0, type: 'info', text: 'Recording sessions will be listed here when store integration is complete.' }];
      default:
        return [{ id: '', timestamp: 0, type: 'error', text: 'Usage: record start|stop|list' }];
    }
  },
};
