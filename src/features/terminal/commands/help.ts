import type { TerminalCommand } from '../useTerminalCommands';
import { getCommandList } from '../useTerminalCommands';

export const helpCommand: TerminalCommand = {
  name: 'help',
  description: 'Show help for all or specific command',
  usage: 'help [command]',
  execute: async (args) => {
    const commands = getCommandList();
    const target = args[0]?.toLowerCase();

    if (target) {
      const cmd = commands.find((c) => c.name === target);
      if (!cmd) {
        return [{ id: '', timestamp: 0, type: 'error', text: `Unknown command: ${target}` }];
      }
      return [
        { id: '', timestamp: 0, type: 'info', text: `${cmd.name} — ${cmd.description}` },
        { id: '', timestamp: 0, type: 'output', text: `Usage: ${cmd.usage}` },
      ];
    }

    const header = { id: '', timestamp: 0, type: 'info' as const, text: 'Available commands:' };
    const rows = commands.map((cmd) => ({
      id: '', timestamp: 0, type: 'output' as const,
      text: `  ${cmd.name.padEnd(10)} ${cmd.description}`,
    }));
    const footer = {
      id: '', timestamp: 0, type: 'info' as const,
      text: 'Type "help <command>" for detailed usage.',
    };

    return [header, ...rows, footer];
  },
};
