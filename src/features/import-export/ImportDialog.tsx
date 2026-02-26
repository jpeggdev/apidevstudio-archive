import { useState } from 'react'
import { FileUp, FileText, Terminal, Archive, Database } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import { useProjectStore, useEndpointStore } from '@/shared/stores'
import { importCommands } from '@/services/tauri'
import { open } from '@tauri-apps/plugin-dialog'

type ImportFormat = 'openapi' | 'postman' | 'curl' | 'archive' | 'json'

const FORMAT_OPTIONS: { value: ImportFormat; label: string; icon: React.ReactNode; ext: string }[] = [
  { value: 'openapi', label: 'OpenAPI', icon: <FileText size={16} />, ext: '*.json,*.yaml,*.yml' },
  { value: 'postman', label: 'Postman', icon: <FileUp size={16} />, ext: '*.json' },
  { value: 'curl', label: 'cURL', icon: <Terminal size={16} />, ext: '' },
  { value: 'archive', label: 'Project Archive', icon: <Archive size={16} />, ext: '*.zip' },
  { value: 'json', label: 'JSON Endpoints', icon: <Database size={16} />, ext: '*.json' },
]

export function ImportDialog() {
  const isOpen = useImportExportStore((s) => s.importOpen)
  const step = useImportExportStore((s) => s.importStep)
  const format = useImportExportStore((s) => s.importFormat)
  const closeImport = useImportExportStore((s) => s.closeImport)
  const setFormat = useImportExportStore((s) => s.setImportFormat)
  const setStep = useImportExportStore((s) => s.setImportStep)
  const activeProject = useProjectStore((s) => s.activeProject)
  const loadEndpoints = useEndpointStore((s) => s.loadEndpoints)
  const [curlInput, setCurlInput] = useState('')
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  async function handleFileSelect() {
    if (!format) return
    const opt = FORMAT_OPTIONS.find((f) => f.value === format)
    const file = await open({
      filters: opt?.ext ? [{ name: opt.label, extensions: opt.ext.replace(/\*\./g, '').split(',') }] : undefined,
    })
    if (!file || !activeProject) return

    setImporting(true)
    setStep('importing')
    try {
      if (format === 'openapi') {
        const summary = await importCommands.openapi({
          project_id: activeProject.id,
          file_path: file,
          selected_items: [],
          overwrite: false,
        })
        setResult(`Imported ${summary.imported} endpoint(s), skipped ${summary.skipped}`)
      } else if (format === 'postman') {
        const summary = await importCommands.postman({
          project_id: activeProject.id,
          file_path: file,
          selected_items: [],
          overwrite: false,
        })
        setResult(`Imported ${summary.imported} endpoint(s), skipped ${summary.skipped}`)
      } else if (format === 'json') {
        const summary = await importCommands.jsonEndpoints({
          project_id: activeProject.id,
          file_path: file,
          overwrite: false,
        })
        setResult(`Imported ${summary.imported} endpoint(s), skipped ${summary.skipped}`)
      } else if (format === 'archive') {
        const archiveResult = await importCommands.archive({
          filePath: file,
          conflictResolution: 'rename',
        })
        setResult(`Imported project "${archiveResult.projectName}" with ${archiveResult.endpointCount} endpoint(s)`)
      }
      await loadEndpoints(activeProject.id)
      setStep('done')
    } catch (e) {
      setResult(`Error: ${e instanceof Error ? e.message : String(e)}`)
      setStep('done')
    }
    setImporting(false)
  }

  async function handleCurlImport() {
    if (!curlInput.trim() || !activeProject) return
    setImporting(true)
    setStep('importing')
    try {
      await importCommands.curl(curlInput, {
        project_id: activeProject.id,
        endpoint_name: 'Imported from cURL',
        endpoint_type: 'mock',
        include_auth_headers: false,
      })
      await loadEndpoints(activeProject.id)
      setResult('Imported 1 endpoint from cURL')
      setStep('done')
    } catch (e) {
      setResult(`Error: ${e instanceof Error ? e.message : String(e)}`)
      setStep('done')
    }
    setImporting(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeImport()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[14px]">Import</DialogTitle>
        </DialogHeader>

        {step === 'format' && (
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

        {step === 'source' && format === 'curl' && (
          <div className="space-y-3">
            <textarea
              value={curlInput}
              onChange={(e) => setCurlInput(e.target.value)}
              placeholder="Paste cURL command here..."
              className="h-32 w-full rounded border border-border bg-bg-raised p-2 font-mono text-[12px] text-text-0 placeholder:text-text-2 focus:border-accent focus:outline-none"
              spellCheck={false}
            />
            <button
              onClick={handleCurlImport}
              disabled={!curlInput.trim() || importing}
              className="w-full rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              Import
            </button>
          </div>
        )}

        {step === 'source' && format !== 'curl' && (
          <div className="space-y-3">
            <button
              onClick={handleFileSelect}
              disabled={importing}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-border py-8 text-[12px] text-text-2 hover:border-accent hover:text-accent"
            >
              <FileUp size={16} />
              Choose file
            </button>
          </div>
        )}

        {step === 'importing' && (
          <div className="py-6 text-center text-[12px] text-text-2">Importing...</div>
        )}

        {step === 'done' && result && (
          <div className="space-y-3">
            <p className="text-[12px] text-text-0">{result}</p>
            <button
              onClick={closeImport}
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
