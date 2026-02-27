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
          <span className="font-mono font-semibold text-text-0 break-all">{entries[key] ?? 'null'}</span>
        </div>
      ))}
    </div>
  )
}
