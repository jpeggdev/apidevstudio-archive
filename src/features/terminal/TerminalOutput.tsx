import { useEffect, useRef } from 'react'
import { useTerminalStore } from '@/shared/stores/terminalStore'

export function TerminalOutput() {
  const entries = useTerminalStore((s) => s.entries)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [entries.length])

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-3 py-1 font-mono text-[12px]">
      {entries.map((entry) => (
        <div
          key={entry.id}
          className={`whitespace-pre-wrap py-px ${
            entry.type === 'input' ? 'text-text-2' :
            entry.type === 'error' ? 'text-red' :
            'text-text-0'
          }`}
        >
          {entry.text}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  )
}
