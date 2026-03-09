import { Badge } from '@/shared/components/ui/badge'
import type { HttpMethod } from '@/shared/types'

const METHOD_COLORS: Record<HttpMethod, string> = {
  GET: 'bg-green-soft text-green',
  POST: 'bg-accent-soft text-accent',
  PUT: 'bg-yellow-soft text-yellow',
  PATCH: 'bg-yellow-soft text-yellow',
  DELETE: 'bg-red-soft text-red',
  OPTIONS: 'bg-bg-hover text-text-2',
  HEAD: 'bg-bg-hover text-text-2',
}

const METHOD_LABEL: Record<HttpMethod, string> = {
  GET: 'GET',
  POST: 'POST',
  PUT: 'PUT',
  PATCH: 'PATCH',
  DELETE: 'DEL',
  OPTIONS: 'OPT',
  HEAD: 'HEAD',
}

const WEBHOOK_COLORS = 'bg-purple-soft text-purple'

interface MethodBadgeProps {
  method: HttpMethod
  isWebhook?: boolean
  enabled?: boolean
}

export function MethodBadge({ method, isWebhook, enabled = true }: MethodBadgeProps) {
  const colors = isWebhook ? WEBHOOK_COLORS : METHOD_COLORS[method]
  const label = isWebhook ? 'WH' : METHOD_LABEL[method]

  return (
    <Badge
      className={`${colors} w-12 shrink-0 justify-center px-2 py-0 font-mono text-[13px] font-bold leading-4 rounded${
        !enabled ? ' opacity-50' : ''
      }`}
    >
      {label}
    </Badge>
  )
}
