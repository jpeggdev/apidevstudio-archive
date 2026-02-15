import type { TerminalCommand } from '../useTerminalCommands';

export const replayCommand: TerminalCommand = {
  name: 'replay',
  description: 'Replay a recording session',
  usage: 'replay <session-id>',
  execute: async (args) => {
    const sessionId = args[0];
    if (!sessionId) {
      return [{ id: '', timestamp: 0, type: 'error', text: 'Usage: replay <session-id>' }];
    }

    return [
      { id: '', timestamp: 0, type: 'info', text: `Replay for session ${sessionId} will be executed when store integration is complete.` },
    ];
  },
};
