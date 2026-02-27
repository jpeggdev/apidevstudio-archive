import { useMemo, useState, useRef, type KeyboardEvent } from 'react'
import { useTerminalStore } from '@/shared/stores/terminalStore'
import { useTerminalCommands } from './useTerminalCommands'
import {
  Terminal,
  TerminalContent,
} from '@/shared/components/ai-elements/terminal'

export function TerminalPanel() {
  const entries = useTerminalStore((s) => s.entries)
  const clear = useTerminalStore((s) => s.clear)
  const { execute } = useTerminalCommands()

  const output = useMemo(
    () => entries.map((e) => e.text).join('\n'),
    [entries]
  )

  return (
    <Terminal
      output={output}
      onClear={clear}
      className="h-full rounded-none border-0 bg-bg-surface text-text-0"
    >
      <TerminalContent className="min-h-0 flex-1 max-h-none p-3 text-[12px] leading-relaxed text-text-0 bg-bg-base" />
      <TerminalInput onSubmit={execute} />
    </Terminal>
  )
}

function TerminalInput({ onSubmit }: { onSubmit: (command: string) => void }) {
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const navigateHistory = useTerminalStore((s) => s.navigateHistory)

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && value.trim()) {
      onSubmit(value)
      setValue('')
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setValue(navigateHistory('up'))
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setValue(navigateHistory('down'))
    }
  }

  return (
    <div className="flex items-center border-t border-border px-3 py-1">
      <span className="mr-2 font-mono text-[11px] text-accent">$</span>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type a command..."
        className="terminal-input flex-1 bg-transparent font-mono text-[12px] text-text-0 placeholder:text-text-2"
        spellCheck={false}
        autoComplete="off"
      />
    </div>
  )
}
