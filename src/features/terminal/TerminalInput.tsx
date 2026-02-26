import { useState, useRef, type KeyboardEvent } from 'react'
import { useTerminalStore } from '@/shared/stores/terminalStore'

interface TerminalInputProps {
  onSubmit: (command: string) => void
}

export function TerminalInput({ onSubmit }: TerminalInputProps) {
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
      <span className="mr-2 text-[11px] font-mono text-accent">$</span>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type a command..."
        className="flex-1 bg-transparent text-[12px] font-mono text-text-0 placeholder:text-text-2 focus:outline-none"
        spellCheck={false}
        autoComplete="off"
      />
    </div>
  )
}
