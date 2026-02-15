import type { TerminalCommand } from '../useTerminalCommands';

export const flowCommand: TerminalCommand = {
  name: 'flow',
  description: 'Flow management',
  usage: 'flow list|run <id>|validate <id>',
  execute: async (args) => {
    const sub = args[0];

    switch (sub) {
      case 'list':
        return [{ id: '', timestamp: 0, type: 'info', text: 'Flow list will be shown when store integration is complete.' }];
      case 'run': {
        const id = args[1];
        if (!id) return [{ id: '', timestamp: 0, type: 'error', text: 'Usage: flow run <id>' }];
        return [{ id: '', timestamp: 0, type: 'info', text: `Flow run for ${id} will be triggered when store integration is complete.` }];
      }
      case 'validate': {
        const id = args[1];
        if (!id) return [{ id: '', timestamp: 0, type: 'error', text: 'Usage: flow validate <id>' }];
        return [{ id: '', timestamp: 0, type: 'info', text: `Flow validation for ${id} will be run when store integration is complete.` }];
      }
      default:
        return [{ id: '', timestamp: 0, type: 'error', text: 'Usage: flow list|run <id>|validate <id>' }];
    }
  },
};
