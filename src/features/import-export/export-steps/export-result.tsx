import { CheckCircle2, AlertCircle } from 'lucide-react'
import type { ExportResult } from '@/shared/stores/importExportStore'

interface ExportResultProps {
  result: ExportResult
  onClose: () => void
}

export function ExportResultView({ result, onClose }: ExportResultProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        {result.success ? (
          <CheckCircle2 size={20} className="shrink-0 text-green-500" aria-hidden="true" />
        ) : (
          <AlertCircle size={20} className="shrink-0 text-red-500" aria-hidden="true" />
        )}
        <div className="min-w-0 space-y-1">
          <p className="text-[13px] font-medium text-text-0">
            {result.success ? 'Export Complete' : 'Export Failed'}
          </p>
          <p className="text-[12px] text-text-1">{result.message}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        Done
      </button>
    </div>
  )
}
