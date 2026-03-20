import { useState } from 'react'
import { Copy, Check } from 'lucide-react'

interface KeyValueGridProps {
  entries: Record<string, string | null | undefined>
  emptyMessage?: string
}

export function KeyValueGrid({ entries, emptyMessage = 'None' }: KeyValueGridProps) {
  const keys = Object.keys(entries)

  if (keys.length === 0) {
    return <span className="text-[12px] text-text-2">{emptyMessage}</span>
  }

  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[12px]">
      {keys.map((key) => (
        <div key={key} className="contents">
          <span className="text-text-2">{key}</span>
          <CopyableValue value={entries[key] ?? 'null'} />
        </div>
      ))}
    </div>
  )
}

function CopyableValue({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <span className="group/val inline-flex items-center gap-1.5 font-mono font-semibold text-text-0 break-all">
      {value}
      <button
        onClick={handleCopy}
        className="inline-flex shrink-0 items-center opacity-0 transition-opacity group-hover/val:opacity-100"
        title="Copy value"
      >
        {copied ? (
          <Check size={11} className="text-green" />
        ) : (
          <Copy size={11} className="text-text-2 hover:text-text-0" />
        )}
      </button>
    </span>
  )
}
