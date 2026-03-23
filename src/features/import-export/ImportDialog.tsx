import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import { useProjectStore, useEndpointStore } from '@/shared/stores'
import { useLicenseStore } from '@/shared/stores/licenseStore'
import { importCommands } from '@/services/tauri'
import { open } from '@tauri-apps/plugin-dialog'
import { FormatStep } from './import-steps/format-step'
import { ImportProgress } from './import-steps/import-progress'
import { ImportResultView } from './import-steps/import-result'
import { OpenapiPreview } from './import-steps/openapi-preview'
import { PostmanPreview } from './import-steps/postman-preview'
import { JsonPreview } from './import-steps/json-preview'
import { CurlPreview } from './import-steps/curl-preview'
import { ArchivePreview } from './import-steps/archive-preview'
import type { ImportFormat } from '@/shared/stores/importExportStore'

const FILE_FILTERS: Record<string, { name: string; extensions: string[] }> = {
  openapi: { name: 'OpenAPI', extensions: ['json', 'yaml', 'yml'] },
  postman: { name: 'Postman Collection', extensions: ['json'] },
  archive: { name: 'Project Archive', extensions: ['zip'] },
  json: { name: 'JSON Endpoints', extensions: ['json'] },
}

const STEP_TITLES: Record<string, string> = {
  format: 'Import',
  source: 'Select Source',
  preview: 'Preview',
  importing: 'Importing',
  done: 'Result',
}

export function ImportDialog() {
  const isOpen = useImportExportStore((s) => s.importOpen)
  const step = useImportExportStore((s) => s.importStep)
  const format = useImportExportStore((s) => s.importFormat)
  const previewData = useImportExportStore((s) => s.previewData)
  const importResult = useImportExportStore((s) => s.importResult)
  const filePath = useImportExportStore((s) => s.importFilePath)
  const targetProjectId = useImportExportStore((s) => s.targetProjectId)
  const closeImport = useImportExportStore((s) => s.closeImport)
  const setFormat = useImportExportStore((s) => s.setImportFormat)
  const setStep = useImportExportStore((s) => s.setImportStep)
  const setFilePath = useImportExportStore((s) => s.setImportFilePath)
  const setPreviewData = useImportExportStore((s) => s.setPreviewData)
  const setImportResult = useImportExportStore((s) => s.setImportResult)
  const goBack = useImportExportStore((s) => s.importGoBack)

  const activeProject = useProjectStore((s) => s.activeProject)
  const loadEndpoints = useEndpointStore((s) => s.loadEndpoints)
  const canUse = useLicenseStore((s) => s.canUse)

  const [curlInput, setCurlInput] = useState('')
  const [overwrite, setOverwrite] = useState(false)

  const projectId = targetProjectId ?? activeProject?.id

  async function handleFormatSelect(fmt: ImportFormat) {
    if (!canUse('import_export')) return
    setFormat(fmt)
    if (fmt === 'curl') return // curl goes to source step (textarea)

    // For file-based formats, immediately open file picker
    const filter = FILE_FILTERS[fmt]
    const file = await open({
      filters: filter ? [filter] : undefined,
    })
    if (!file) {
      goBack()
      return
    }
    setFilePath(file)

    // Parse for preview
    setStep('preview')
    try {
      if (fmt === 'openapi') {
        const spec = await importCommands.parseOpenapiForPreview(file)
        setPreviewData({ type: 'openapi', data: spec })
      } else if (fmt === 'postman') {
        const preview = await importCommands.parsePostmanForPreview(file)
        setPreviewData({ type: 'postman', data: preview })
      } else if (fmt === 'json') {
        const preview = await importCommands.parseJsonForPreview(file)
        setPreviewData({ type: 'json', data: preview })
      } else if (fmt === 'archive') {
        const preview = await importCommands.previewArchive(file)
        setPreviewData({ type: 'archive', data: preview })
      }
    } catch (e) {
      setImportResult({ success: false, message: `Failed to parse file: ${e instanceof Error ? e.message : String(e)}` })
      setStep('done')
    }
  }

  async function handleCurlPreview() {
    if (!curlInput.trim()) return
    setStep('preview')
    try {
      const parsed = await importCommands.parseCurl(curlInput)
      setPreviewData({ type: 'curl', data: parsed })
    } catch (e) {
      setImportResult({ success: false, message: `Failed to parse cURL: ${e instanceof Error ? e.message : String(e)}` })
      setStep('done')
    }
  }

  async function handleImportOpenapi() {
    if (!filePath || !projectId) return
    setStep('importing')
    try {
      const summary = await importCommands.openapi({
        project_id: projectId,
        file_path: filePath,
        selected_items: [],
        overwrite,
      })
      await loadEndpoints(projectId)
      setImportResult({
        success: summary.success,
        message: `Imported ${summary.imported} endpoint${summary.imported !== 1 ? 's' : ''}${summary.skipped ? `, skipped ${summary.skipped}` : ''}`,
        details: { imported: summary.imported, skipped: summary.skipped, errors: summary.errors },
      })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleImportPostman() {
    if (!filePath || !projectId) return
    setStep('importing')
    try {
      const summary = await importCommands.postman({
        project_id: projectId,
        file_path: filePath,
        selected_items: [],
        overwrite,
      })
      await loadEndpoints(projectId)
      setImportResult({
        success: summary.success,
        message: `Imported ${summary.imported} endpoint${summary.imported !== 1 ? 's' : ''}${summary.skipped ? `, skipped ${summary.skipped}` : ''}`,
        details: { imported: summary.imported, skipped: summary.skipped, errors: summary.errors },
      })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleImportJson() {
    if (!filePath || !projectId) return
    setStep('importing')
    try {
      const summary = await importCommands.jsonEndpoints({
        project_id: projectId,
        file_path: filePath,
        overwrite,
      })
      await loadEndpoints(projectId)
      setImportResult({
        success: summary.success,
        message: `Imported ${summary.imported} endpoint${summary.imported !== 1 ? 's' : ''}${summary.skipped ? `, skipped ${summary.skipped}` : ''}`,
        details: { imported: summary.imported, skipped: summary.skipped, errors: summary.errors },
      })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleImportCurl(options: { endpointName: string; endpointType: string; includeAuthHeaders: boolean }) {
    if (!curlInput.trim() || !projectId) return
    setStep('importing')
    try {
      await importCommands.curl(curlInput, {
        project_id: projectId,
        endpoint_name: options.endpointName,
        endpoint_type: options.endpointType,
        include_auth_headers: options.includeAuthHeaders,
      })
      await loadEndpoints(projectId)
      setImportResult({ success: true, message: 'Imported 1 endpoint from cURL' })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  async function handleImportArchive(conflictResolution: 'create_new' | 'replace_existing', existingProjectId?: string) {
    if (!filePath) return
    setStep('importing')
    try {
      const result = await importCommands.archive({
        filePath,
        conflictResolution,
        existingProjectId: existingProjectId ?? null,
      })
      setImportResult({
        success: result.success,
        message: `Imported project "${result.projectName}" with ${result.endpointCount} endpoint${result.endpointCount !== 1 ? 's' : ''}${result.recordingCount ? `, ${result.recordingCount} recording${result.recordingCount !== 1 ? 's' : ''}` : ''}`,
      })
    } catch (e) {
      setImportResult({ success: false, message: e instanceof Error ? e.message : String(e) })
    }
    setStep('done')
  }

  const canGoBack = step === 'source' || (step === 'preview' && format === 'curl')

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeImport()}>
      <DialogContent className="sm:max-w-2xl sm:min-h-[28rem]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[14px]">
            {canGoBack && (
              <button type="button" onClick={goBack} className="rounded p-0.5 hover:bg-bg-hover" aria-label="Go back">
                <ArrowLeft size={14} aria-hidden="true" />
              </button>
            )}
            {STEP_TITLES[step] ?? 'Import'}
          </DialogTitle>
        </DialogHeader>

        {step === 'format' && (
          <FormatStep onSelect={handleFormatSelect} />
        )}

        {step === 'source' && format === 'curl' && (
          <div className="space-y-3">
            <textarea
              value={curlInput}
              onChange={(e) => setCurlInput(e.target.value)}
              placeholder="Paste cURL command here..."
              className="h-32 w-full rounded border border-border bg-bg-raised p-2 font-mono text-[12px] text-text-0 placeholder:text-text-2 focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              spellCheck={false}
            />
            <button
              type="button"
              onClick={handleCurlPreview}
              disabled={!curlInput.trim()}
              className="w-full rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              Parse
            </button>
          </div>
        )}

        {step === 'preview' && previewData?.type === 'openapi' && (
          <OpenapiPreview spec={previewData.data} overwrite={overwrite} onOverwriteChange={setOverwrite} onConfirm={handleImportOpenapi} onBack={goBack} />
        )}

        {step === 'preview' && previewData?.type === 'postman' && (
          <PostmanPreview preview={previewData.data} overwrite={overwrite} onOverwriteChange={setOverwrite} onConfirm={handleImportPostman} onBack={goBack} />
        )}

        {step === 'preview' && previewData?.type === 'json' && (
          <JsonPreview preview={previewData.data} overwrite={overwrite} onOverwriteChange={setOverwrite} onConfirm={handleImportJson} onBack={goBack} />
        )}

        {step === 'preview' && previewData?.type === 'curl' && (
          <CurlPreview parsed={previewData.data} onConfirm={handleImportCurl} onBack={() => { setPreviewData(null); setStep('source') }} />
        )}

        {step === 'preview' && previewData?.type === 'archive' && (
          <ArchivePreview preview={previewData.data} onConfirm={handleImportArchive} onBack={goBack} />
        )}

        {step === 'importing' && (
          <ImportProgress />
        )}

        {step === 'done' && importResult && (
          <ImportResultView result={importResult} onClose={closeImport} />
        )}
      </DialogContent>
    </Dialog>
  )
}
