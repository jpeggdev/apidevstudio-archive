import type { TerminalCommand } from '../useTerminalCommands';

export const watchCommand: TerminalCommand = {
  name: 'watch',
  description: 'Live tail of incoming requests',
  usage: 'watch [filter]',
  execute: async (args) => {
    const filter = args.join(' ') || '*';
    return [
      { id: '', timestamp: 0, type: 'info', text: `Watching incoming requests (filter: ${filter})...` },
      { id: '', timestamp: 0, type: 'info', text: 'Live tailing will be wired when event subscription integration is complete.' },
    ];
  },
};
