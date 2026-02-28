import { CheckCircle2, AlertCircle, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { ImportResult } from '@/shared/stores/importExportStore'

interface ImportResultProps {
  result: ImportResult
  onClose: () => void
}

export function ImportResultView({ result, onClose }: ImportResultProps) {
  const [errorsExpanded, setErrorsExpanded] = useState(false)
  const errors = result.details?.errors ?? []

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
            {result.success ? 'Import Complete' : 'Import Failed'}
          </p>
          <p className="text-[12px] text-text-1">{result.message}</p>
        </div>
      </div>

      {result.details && (
        <div className="flex gap-4 text-[11px] text-text-2">
          <span>Imported: {result.details.imported}</span>
          <span>Skipped: {result.details.skipped}</span>
          {errors.length > 0 && <span className="text-red-500">Errors: {errors.length}</span>}
        </div>
      )}

      {errors.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setErrorsExpanded(!errorsExpanded)}
            className="flex items-center gap-1 text-[11px] text-text-2 hover:text-text-0"
          >
            <ChevronDown
              size={12}
              className={`transition-transform ${errorsExpanded ? 'rotate-0' : '-rotate-90'}`}
              aria-hidden="true"
            />
            {errors.length} error{errors.length !== 1 ? 's' : ''}
          </button>
          {errorsExpanded && (
            <ul className="mt-2 max-h-32 space-y-1 overflow-auto text-[11px]">
              {errors.map((err, i) => (
                <li key={i} className="text-red-400">
                  <span className="font-mono">{err.method.toUpperCase()} {err.path}</span>: {err.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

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
