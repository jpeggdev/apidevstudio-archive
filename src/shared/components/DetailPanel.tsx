import type { ReactNode } from 'react'
import { MousePointerClick } from 'lucide-react'

interface DetailPanelProps {
  title?: string
  subtitle?: string
  children: ReactNode
}

export function DetailPanel({ title, subtitle, children }: DetailPanelProps) {
  return (
    <div className="flex h-full flex-col">
      {title && (
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2">
          <h2 className="text-[13px] font-semibold text-text-0">{title}</h2>
          {subtitle && (
            <span className="text-[11px] text-text-2">{subtitle}</span>
          )}
        </div>
      )}
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  )
}

export function DetailEmptyState({ message = 'Select an item to view details' }: { message?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-text-2">
      <MousePointerClick size={24} strokeWidth={1} />
      <span className="text-[12px]">{message}</span>
    </div>
  )
}
