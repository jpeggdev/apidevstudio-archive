import { Badge } from '@/shared/components/ui/badge'

const METHOD_CLASSES: Record<string, string> = {
  GET: 'bg-green/15 text-green',
  POST: 'bg-accent/15 text-accent',
  PUT: 'bg-yellow/15 text-yellow',
  PATCH: 'bg-yellow/15 text-yellow',
  DELETE: 'bg-red/15 text-red',
  OPTIONS: 'bg-bg-raised text-text-2',
  HEAD: 'bg-bg-raised text-text-2',
}

export function MethodBadge({ method }: { method: string }) {
  const upper = method.toUpperCase()
  const colorClass = METHOD_CLASSES[upper] ?? 'bg-bg-raised text-text-2'

  return (
    <Badge variant="ghost" className={`${colorClass} inline-flex h-5 items-center rounded px-1.5 py-0 font-mono text-[11px] font-bold leading-none`}>
      {upper}
    </Badge>
  )
}

function statusColorClass(code: number): string {
  if (code >= 500) return 'text-red'
  if (code >= 400) return 'text-yellow'
  if (code >= 300) return 'text-text-1'
  return 'text-green'
}

export function StatusBadge({ code, text }: { code: number; text?: string }) {
  return (
    <span className={`font-mono text-[14px] font-bold ${statusColorClass(code)}`}>
      {code}{text ? ` ${text}` : ''}
    </span>
  )
}
