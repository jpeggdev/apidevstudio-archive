import { useTerminalStore } from '@/shared/stores/terminalStore'
import { useServerStore, useProjectStore, useFeedStore } from '@/shared/stores'

const COMMANDS: Record<string, string> = {
  help: 'Show available commands',
  status: 'Show server status',
  clear: 'Clear terminal',
  feed: 'Show recent requests (--last N)',
  'feed --last': 'Show last N requests',
}

export function useTerminalCommands() {
  const addEntry = useTerminalStore((s) => s.addEntry)
  const addCommand = useTerminalStore((s) => s.addCommand)
  const clear = useTerminalStore((s) => s.clear)

  function execute(input: string) {
    const trimmed = input.trim()
    if (!trimmed) return

    addCommand(trimmed)
    addEntry('input', `> ${trimmed}`)

    const [cmd, ...args] = trimmed.split(/\s+/)

    switch (cmd.toLowerCase()) {
      case 'help':
        handleHelp()
        break
      case 'status':
        handleStatus()
        break
      case 'clear':
        clear()
        break
      case 'feed':
        handleFeed(args)
        break
      default:
        addEntry('error', `Unknown command: ${cmd}. Type "help" for available commands.`)
    }
  }

  function handleHelp() {
    const lines = Object.entries(COMMANDS).map(([cmd, desc]) => `  ${cmd.padEnd(16)} ${desc}`)
    addEntry('output', `Available commands:\n${lines.join('\n')}`)
  }

  function handleStatus() {
    const { isRunning, port } = useServerStore.getState()
    const project = useProjectStore.getState().activeProject

    if (!project) {
      addEntry('output', 'No active project')
      return
    }

    const status = isRunning ? `Running on port ${port}` : 'Stopped'
    addEntry('output', `Project: ${project.name}\nServer: ${status}`)
  }

  function handleFeed(args: string[]) {
    const lastIdx = args.indexOf('--last')
    const count = lastIdx >= 0 ? parseInt(args[lastIdx + 1], 10) || 5 : 5

    const requests = useFeedStore.getState().requests.slice(0, count)
    if (requests.length === 0) {
      addEntry('output', 'No requests in feed')
      return
    }

    const lines = requests.map((r) =>
      `  ${r.method.padEnd(7)} ${r.status_code} ${r.path} (${r.duration ?? '--'}ms)`
    )
    addEntry('output', `Last ${requests.length} requests:\n${lines.join('\n')}`)
  }

  return { execute }
}
