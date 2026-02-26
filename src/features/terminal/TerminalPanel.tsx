import { useTerminalStore } from '@/shared/stores/terminalStore'
import { TerminalOutput } from './TerminalOutput'
import { TerminalInput } from './TerminalInput'
import { useTerminalCommands } from './useTerminalCommands'

export function TerminalPanel() {
  const activeTab = useTerminalStore((s) => s.activeTab)
  const setActiveTab = useTerminalStore((s) => s.setActiveTab)
  const { execute } = useTerminalCommands()

  const tabs = ['console', 'history', 'logs'] as const

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-border px-3 py-1">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded px-2 py-0.5 text-[11px] capitalize ${
              activeTab === tab
                ? 'bg-bg-hover text-text-0'
                : 'text-text-2 hover:text-text-1'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      <TerminalOutput />
      <TerminalInput onSubmit={execute} />
    </div>
  )
}
