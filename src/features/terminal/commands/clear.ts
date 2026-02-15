import type { TerminalCommand } from '../useTerminalCommands';

export const clearCommand: TerminalCommand = {
  name: 'clear',
  description: 'Clear terminal output',
  usage: 'clear',
  execute: async () => {
    // The Terminal component checks for the 'clear' command name
    // and calls clearOutput() on the history hook.
    return [];
  },
};
