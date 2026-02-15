import { useCallback, useMemo } from 'react';
import type { TerminalLine } from './useTerminalHistory';
import { statusCommand } from './commands/status';
import { feedCommand } from './commands/feed';
import { inspectCommand } from './commands/inspect';
import { recordCommand } from './commands/record';
import { replayCommand } from './commands/replay';
import { tunnelCommand } from './commands/tunnel';
import { watchCommand } from './commands/watch';
import { flowCommand } from './commands/flow';
import { helpCommand } from './commands/help';
import { clearCommand } from './commands/clear';

export interface CommandContext {
  addLine: (line: Omit<TerminalLine, 'id' | 'timestamp'>) => void;
}

export interface TerminalCommand {
  name: string;
  description: string;
  usage: string;
  execute: (args: string[], context: CommandContext) => Promise<TerminalLine[]>;
}

const allCommands: TerminalCommand[] = [
  statusCommand,
  feedCommand,
  inspectCommand,
  recordCommand,
  replayCommand,
  tunnelCommand,
  watchCommand,
  flowCommand,
  helpCommand,
  clearCommand,
];

// Expose command list for help command
export function getCommandList(): TerminalCommand[] {
  return allCommands;
}

export function useTerminalCommands() {
  const commandMap = useMemo(() => {
    const map = new Map<string, TerminalCommand>();
    for (const cmd of allCommands) {
      map.set(cmd.name, cmd);
    }
    return map;
  }, []);

  const execute = useCallback(
    async (input: string, context: CommandContext): Promise<{ lines: TerminalLine[]; isClear: boolean }> => {
      const trimmed = input.trim();
      if (!trimmed) return { lines: [], isClear: false };

      const parts = trimmed.split(/\s+/);
      const name = parts[0].toLowerCase();
      const args = parts.slice(1);

      const cmd = commandMap.get(name);
      if (!cmd) {
        return {
          lines: [
            {
              id: '',
              type: 'error',
              text: `Unknown command: ${name}. Type "help" for available commands.`,
              timestamp: 0,
            },
          ],
          isClear: false,
        };
      }

      const result = await cmd.execute(args, context);
      return { lines: result, isClear: name === 'clear' };
    },
    [commandMap],
  );

  const complete = useCallback(
    (partial: string): string[] => {
      if (!partial) return [];
      const lower = partial.toLowerCase();
      return allCommands
        .filter((cmd) => cmd.name.startsWith(lower))
        .map((cmd) => cmd.name);
    },
    [],
  );

  return { execute, complete, commands: allCommands };
}
