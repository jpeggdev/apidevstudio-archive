import type { TerminalCommand } from '../useTerminalCommands';
import { useServerStore } from '@/shared/stores';
import { useLicenseStore } from '@/shared/stores';

export const statusCommand: TerminalCommand = {
  name: 'status',
  description: 'Show server status, port, endpoint counts, license',
  usage: 'status',
  execute: async () => {
    const { isRunning, port, httpsEnabled } = useServerStore.getState();
    const { tier, email } = useLicenseStore.getState();

    const lines = [
      { id: '', timestamp: 0, type: 'info' as const, text: '--- Server Status ---' },
      {
        id: '', timestamp: 0,
        type: isRunning ? ('success' as const) : ('error' as const),
        text: `State:    ${isRunning ? 'Running' : 'Stopped'}`,
      },
      { id: '', timestamp: 0, type: 'output' as const, text: `Port:     ${port ?? 'N/A'}` },
      { id: '', timestamp: 0, type: 'output' as const, text: `HTTPS:    ${httpsEnabled ? 'Enabled' : 'Disabled'}` },
      { id: '', timestamp: 0, type: 'info' as const, text: '--- License ---' },
      { id: '', timestamp: 0, type: 'output' as const, text: `Tier:     ${tier}` },
      { id: '', timestamp: 0, type: 'output' as const, text: `Email:    ${email ?? 'N/A'}` },
    ];

    return lines;
  },
};
