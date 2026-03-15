import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { exportCommands } from '@/services/tauri'

interface OpenapiExportPreviewProps {
  projectId: string
  format: 'json' | 'yaml'
  onSave: () => void
  onBack: () => void
}

export function OpenapiExportPreview({ projectId, format, onSave, onBack }: OpenapiExportPreviewProps) {
  const [content, setContent] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [endpointCount, setEndpointCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    exportCommands.openapiPreview(projectId, format).then((spec) => {
      if (cancelled) return
      setContent(spec)
      try {
        const parsed = format === 'json' ? JSON.parse(spec) : null
        if (parsed?.paths) setEndpointCount(Object.keys(parsed.paths).length)
      } catch { /* ignore parse errors for yaml */ }
    }).catch((e) => {
      if (!cancelled) setError(e instanceof Error ? e.message : String(e))
    })
    return () => { cancelled = true }
  }, [projectId, format])

  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-[12px] text-red-400">{error}</p>
        <button type="button" onClick={onBack} className="w-full rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover">Back</button>
      </div>
    )
  }

  if (content === null) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 size={20} className="animate-spin text-accent" aria-hidden="true" />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {endpointCount > 0 && <p className="shrink-0 text-[13px] text-text-2">{endpointCount} path{endpointCount !== 1 ? 's' : ''}</p>}
      <div className="min-h-0 flex-1 overflow-auto rounded border border-border">
        <pre className="p-3 font-mono text-[13px] text-text-1 leading-relaxed whitespace-pre-wrap break-all select-none">{content}</pre>
      </div>
      <div className="flex shrink-0 justify-end gap-2 pt-1">
        <button type="button" onClick={onBack} className="rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button type="button" onClick={onSave} className="rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Save File
        </button>
      </div>
    </div>
  )
}
