import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { ProjectArchivePreview as ArchivePreviewData } from '@/services/tauri/importExport'

interface ArchivePreviewProps {
  preview: ArchivePreviewData
  onConfirm: (conflictResolution: 'create_new' | 'replace_existing', existingProjectId?: string) => void
  onBack: () => void
}

export function ArchivePreview({ preview, onConfirm, onBack }: ArchivePreviewProps) {
  const [resolution, setResolution] = useState<'create_new' | 'replace_existing'>('create_new')
  const showConflict = preview.nameConflict
  const canReplace = preview.nameConflict && preview.existingProjectId

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-[13px] font-medium text-text-0">{preview.projectName}</h3>
        <div className="flex flex-wrap gap-3 text-[11px] text-text-2">
          <span>{preview.endpointCount} endpoint{preview.endpointCount !== 1 ? 's' : ''}</span>
          {preview.includesRecordings && <span>{preview.recordingCount} recording{preview.recordingCount !== 1 ? 's' : ''}</span>}
          {preview.includesRequests && <span>Includes request history</span>}
        </div>
        <p className="text-[11px] text-text-2">
          Exported: {new Date(preview.exportedAt).toLocaleDateString()} (v{preview.appVersion})
        </p>
      </div>

      {showConflict && (
        <div className="space-y-3 rounded border border-yellow-500/30 bg-yellow-500/5 p-3">
          <div className="flex items-center gap-2 text-[12px] text-yellow-500">
            <AlertTriangle size={14} aria-hidden="true" />
            <span className="font-medium">A project named &ldquo;{preview.projectName}&rdquo; already exists</span>
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[11px] text-text-1">
              <input
                type="radio"
                name="conflict"
                checked={resolution === 'create_new'}
                onChange={() => setResolution('create_new')}
              />
              Create as new project
            </label>
            {canReplace && (
              <label className="flex items-center gap-2 text-[11px] text-text-1">
                <input
                  type="radio"
                  name="conflict"
                  checked={resolution === 'replace_existing'}
                  onChange={() => setResolution('replace_existing')}
                />
                <span>
                  Replace existing project
                  <span className="ml-1 text-[10px] text-red-400">(overwrites all data)</span>
                </span>
              </label>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="flex-1 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Back
        </button>
        <button
          type="button"
          onClick={() => onConfirm(resolution, preview.existingProjectId ?? undefined)}
          className="flex-1 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Import Project
        </button>
      </div>
    </div>
  )
}
