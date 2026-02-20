export function StatusBar() {
  return (
    <div className="flex h-[26px] shrink-0 items-center justify-between border-t border-border bg-bg-inset px-3">
      <div className="flex items-center gap-1.5">
        <span className="inline-block h-2 w-2 rounded-full bg-gray-500" />
        <span className="text-[11px] text-text-2">Stopped</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-[11px] text-text-2">0 endpoints</span>
        <span className="text-[11px] text-text-2">0 requests</span>
      </div>
    </div>
  )
}
