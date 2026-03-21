import { memo } from 'react'
import { Star } from 'lucide-react'
import type { RequestSummary } from '@/shared/types'
import type { HttpMethod } from '@/shared/types'
import { MethodBadge } from '@/features/endpoints/MethodBadge'

const STATUS_COLORS: Record<string, string> = {
  '2': 'text-green',
  '3': 'text-yellow',
  '4': 'text-red',
  '5': 'text-red',
}

function formatTime(timestamp: string): string {
  const date = new Date(timestamp)
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
}

function formatDuration(ms: number | null): string {
  if (ms === null) return '--'
  if (ms < 1) return '<1ms'
  if (ms < 1000) return `${Math.round(ms)}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

interface FeedRowProps {
  request: RequestSummary
  selected: boolean
  checked: boolean
  hasSelection: boolean
  onSelect: (id: string) => void
  onToggleSelect: (id: string) => void
  onStar: (id: string) => void
}

export const FeedRow = memo(function FeedRow({
  request,
  selected,
  checked,
  hasSelection,
  onSelect,
  onToggleSelect,
  onStar,
}: FeedRowProps) {
  const statusGroup = String(request.status_code).charAt(0)
  const statusColor = STATUS_COLORS[statusGroup] ?? 'text-text-2'

  return (
    <div
      className={`group grid h-9 cursor-pointer select-none items-center gap-2 px-3 text-[12px] ${
        selected ? 'bg-accent/10 text-text-0' : 'text-text-1 hover:bg-bg-hover'
      }`}
      style={{ gridTemplateColumns: '20px 60px 48px 1fr 48px 56px 24px' }}
      onClick={() => onSelect(request.id)}
      role="row"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(request.id)
        }
      }}
    >
      {/* Checkbox column */}
      <span
        className={`flex items-center justify-center ${
          hasSelection ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => {
            e.stopPropagation()
            onToggleSelect(request.id)
          }}
          onClick={(e) => e.stopPropagation()}
          className="h-3.5 w-3.5 cursor-pointer rounded border-border accent-accent"
        />
      </span>
      <span className="font-mono text-[13px] text-text-2">
        {formatTime(request.timestamp)}
      </span>
      <MethodBadge method={request.method as HttpMethod} />
      <span className="truncate font-mono text-[13px]">{request.path}</span>
      <span className={`text-right font-mono text-[13px] font-semibold ${statusColor}`}>
        {request.status_code}
      </span>
      <span className="text-right font-mono text-[13px] text-text-2">
        {formatDuration(request.duration)}
      </span>
      <button
        className={`flex h-5 w-5 items-center justify-center rounded ${
          request.is_starred
            ? 'text-yellow'
            : 'text-transparent group-hover:text-text-2'
        }`}
        onClick={(e) => {
          e.stopPropagation()
          onStar(request.id)
        }}
        aria-label={request.is_starred ? 'Unstar' : 'Star'}
      >
        <Star size={12} fill={request.is_starred ? 'currentColor' : 'none'} />
      </button>
    </div>
  )
})
