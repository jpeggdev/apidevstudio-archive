import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import { useProjectStore } from '@/shared/stores'
import { useLicenseStore } from '@/shared/stores/licenseStore'
import { exportCommands } from '@/services/tauri'
import { save } from '@tauri-apps/plugin-dialog'
import { ExportFormatStep } from './export-steps/export-format-step'
import { OpenapiExportPreview } from './export-steps/openapi-preview'
import { ArchiveOptions } from './export-steps/archive-options'
import { DockerOptions } from './export-steps/docker-options'
import { ExportProgress } from './export-steps/export-progress'
import { ExportResultView } from './export-steps/export-result'
import type { ExportFormat } from '@/shared/stores/importExportStore'

const STEP_TITLES: Record<string, string> = {
  format: 'Export',
  options: 'Options',
  preview: 'Export Project - Preview',
  exporting: 'Exporting',
  done: 'Result',
}

export function ExportDialog() {
  const isOpen = useImportExportStore((s) => s.exportOpen)
  const format = useImportExportStore((s) => s.exportFormat)
  const step = useImportExportStore((s) => s.exportStep)
  const exportResult = useImportExportStore((s) => s.exportResult)
  const closeExport = useImportExportStore((s) => s.closeExport)
  const setFormat = useImportExportStore((s) => s.setExportFormat)
  const setStep = useImportExportStore((s) => s.setExportStep)
  const setExportResult = useImportExportStore((s) => s.setExportResult)
  const goBack = useImportExportStore((s) => s.exportGoBack)
  const activeProject = useProjectStore((s) => s.activeProject)
  const canUse = useLicenseStore((s) => s.canUse)

  function handleFormatSelect(fmt: ExportFormat) {
    if (!canUse('import_export')) return
    setFormat(fmt)
    // OpenAPI goes to preview step, others go to options
    if (fmt === 'openapi-json' || fmt === 'openapi-yaml') {
      setStep('preview')
    }
  }

  async function handleOpenapiSave() {
    if (!activeProject || !format) return
    const fmtStr = format === 'openapi-json' ? 'json' : 'yaml'
    const ext = fmtStr === 'json' ? 'json' : 'yaml'
    const safeName = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const filePath = await save({
      defaultPath: `${safeName}.openapi.${ext}`,
      filters: [{ name: `OpenAPI ${ext.toUpperCase()}`, extensions: [ext] }],
    })
    if (!filePath) return

    setStep('exporting')
    try {
      const result = await exportCommands.openapi({
        projectId: activeProject.id,
        format: fmtStr,
        filePath,
      })
      setExportResult({
        success: result.success,
        message: `Exported ${result.endpointCount} endpoint${result.endpointCount !== 1 ? 's' : ''} to ${result.filePath}`,
      })
    } catch (e) {
      setExportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleArchiveExport(options: { includeRecordings: boolean; includeRequests: boolean }) {
    if (!activeProject) return
    const safeName = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const filePath = await save({
      defaultPath: `${safeName}.apidev.zip`,
      filters: [{ name: 'Project Archive', extensions: ['zip'] }],
    })
    if (!filePath) return

    setStep('exporting')
    try {
      const result = await exportCommands.archive({
        projectId: activeProject.id,
        includeRecordings: options.includeRecordings,
        includeRequests: options.includeRequests,
        filePath,
      })
      const size = result.archiveSize >= 1024 * 1024
        ? `${(result.archiveSize / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(result.archiveSize / 1024)} KB`
      setExportResult({
        success: result.success,
        message: `Exported to ${result.filePath} (${size}, ${result.endpointCount} endpoints${result.recordingCount ? `, ${result.recordingCount} recordings` : ''}${result.requestCount ? `, ${result.requestCount} requests` : ''})`,
      })
    } catch (e) {
      setExportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleDockerExport(directoryPath: string) {
    if (!activeProject) return
    setStep('exporting')
    try {
      const result = await exportCommands.docker({
        projectId: activeProject.id,
        directoryPath,
        files: [],
      })
      setExportResult({
        success: result.success,
        message: `Docker package exported to ${result.directoryPath} (${result.fileCount} file${result.fileCount !== 1 ? 's' : ''})`,
      })
    } catch (e) {
      setExportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  const canGoBack = step === 'options' || step === 'preview'
  const isPreview = step === 'preview' && (format === 'openapi-json' || format === 'openapi-yaml')

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeExport()}>
      <DialogContent className={cn(
        'sm:max-w-lg',
        isPreview && 'flex flex-col !w-[70vw] !max-w-[70vw] !h-[70vh] !max-h-[70vh]'
      )}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[14px]">
            {canGoBack && (
              <button type="button" onClick={goBack} className="rounded p-0.5 hover:bg-bg-hover" aria-label="Go back">
                <ArrowLeft size={14} aria-hidden="true" />
              </button>
            )}
            {STEP_TITLES[step] ?? 'Export'}
          </DialogTitle>
        </DialogHeader>

        {step === 'format' && (
          <ExportFormatStep onSelect={handleFormatSelect} />
        )}

        {step === 'preview' && (format === 'openapi-json' || format === 'openapi-yaml') && activeProject && (
          <OpenapiExportPreview
            projectId={activeProject.id}
            format={format === 'openapi-json' ? 'json' : 'yaml'}
            onSave={handleOpenapiSave}
            onBack={goBack}
          />
        )}

        {step === 'options' && format === 'archive' && (
          <ArchiveOptions onConfirm={handleArchiveExport} onBack={goBack} />
        )}

        {step === 'options' && format === 'docker' && (
          <DockerOptions onConfirm={handleDockerExport} onBack={goBack} />
        )}

        {step === 'exporting' && (
          <ExportProgress />
        )}

        {step === 'done' && exportResult && (
          <ExportResultView result={exportResult} onClose={closeExport} />
        )}
      </DialogContent>
    </Dialog>
  )
}
