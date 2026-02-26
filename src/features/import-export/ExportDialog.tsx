import { useState } from 'react'
import { FileDown, FileText, Archive, Container } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import { useProjectStore } from '@/shared/stores'
import { exportCommands } from '@/services/tauri'

type ExportFormat = 'openapi-json' | 'openapi-yaml' | 'archive' | 'docker'

const FORMAT_OPTIONS: { value: ExportFormat; label: string; icon: React.ReactNode }[] = [
  { value: 'openapi-json', label: 'OpenAPI (JSON)', icon: <FileText size={16} /> },
  { value: 'openapi-yaml', label: 'OpenAPI (YAML)', icon: <FileText size={16} /> },
  { value: 'archive', label: 'Project Archive', icon: <Archive size={16} /> },
  { value: 'docker', label: 'Docker Package', icon: <Container size={16} /> },
]

export function ExportDialog() {
  const isOpen = useImportExportStore((s) => s.exportOpen)
  const format = useImportExportStore((s) => s.exportFormat)
  const closeExport = useImportExportStore((s) => s.closeExport)
  const setFormat = useImportExportStore((s) => s.setExportFormat)
  const activeProject = useProjectStore((s) => s.activeProject)
  const [exporting, setExporting] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  async function handleExport() {
    if (!format || !activeProject) return
    setExporting(true)
    try {
      if (format === 'openapi-json' || format === 'openapi-yaml') {
        const fmtStr = format === 'openapi-json' ? 'json' : 'yaml'
        const exportResult = await exportCommands.openapi({
          projectId: activeProject.id,
          format: fmtStr,
          filePath: '',
        })
        setResult(`Exported ${exportResult.endpointCount} endpoint(s) to ${exportResult.filePath}`)
      } else if (format === 'archive') {
        const exportResult = await exportCommands.archive({
          projectId: activeProject.id,
          includeRecordings: false,
          includeRequests: false,
          filePath: '',
        })
        setResult(`Exported project archive (${Math.round(exportResult.archiveSize / 1024)}KB)`)
      } else if (format === 'docker') {
        const exportResult = await exportCommands.docker({
          projectId: activeProject.id,
          directoryPath: '',
          files: [],
        })
        setResult(`Docker package exported to ${exportResult.directoryPath}`)
      }
    } catch (e) {
      setResult(`Error: ${e instanceof Error ? e.message : String(e)}`)
    }
    setExporting(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeExport()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[14px]">Export</DialogTitle>
        </DialogHeader>

        {!format && !result && (
          <div className="grid grid-cols-2 gap-2">
            {FORMAT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setFormat(opt.value)}
                className="flex items-center gap-2 rounded-md border border-border p-3 text-left text-[12px] text-text-1 hover:border-accent hover:bg-accent/5"
              >
                {opt.icon}
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {format && !result && (
          <div className="space-y-3">
            <p className="text-[12px] text-text-1">
              Export as {FORMAT_OPTIONS.find((o) => o.value === format)?.label}
            </p>
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex w-full items-center justify-center gap-2 rounded bg-accent px-3 py-2 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              <FileDown size={14} />
              {exporting ? 'Exporting...' : 'Export'}
            </button>
          </div>
        )}

        {result && (
          <div className="space-y-3">
            <p className="text-[12px] text-text-0">{result}</p>
            <button
              onClick={closeExport}
              className="w-full rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90"
            >
              Done
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
