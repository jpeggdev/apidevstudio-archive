import { useMemo } from 'react'
import type { PostmanPreview as PostmanPreviewData } from '@/services/tauri/importExport'
import { EndpointListPreview } from './endpoint-list-preview'
import { Switch } from '@/shared/components/ui/switch'
import { Label } from '@/shared/components/ui/label'

interface PostmanPreviewProps {
  preview: PostmanPreviewData
  overwrite: boolean
  onOverwriteChange: (v: boolean) => void
  onConfirm: () => void
  onBack: () => void
}

export function PostmanPreview({ preview, overwrite, onOverwriteChange, onConfirm, onBack }: PostmanPreviewProps) {
  const endpoints = useMemo(() =>
    (preview.requests ?? []).map((r) => ({ path: r.path, method: r.method, summary: r.name })),
    [preview.requests]
  )

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-[13px] font-medium text-text-0">{preview.name || 'Untitled Collection'}</h3>
        {preview.description && <p className="text-[11px] text-text-2 line-clamp-2">{preview.description}</p>}
        <p className="text-[12px] text-text-1">{endpoints.length} endpoint{endpoints.length !== 1 ? 's' : ''} found</p>
      </div>

      <div className="max-h-48 overflow-auto rounded border border-border">
        <EndpointListPreview endpoints={endpoints} />
      </div>

      <div className="flex items-center gap-2">
        <Switch id="overwrite-postman" checked={overwrite} onCheckedChange={onOverwriteChange} />
        <Label htmlFor="overwrite-postman" className="text-[11px] text-text-2">Replace existing endpoints with same path/method</Label>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button type="button" onClick={onConfirm} className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Import {endpoints.length} Endpoint{endpoints.length !== 1 ? 's' : ''}
        </button>
      </div>
    </div>
  )
}
