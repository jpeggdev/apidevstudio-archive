import { useEffect, useState } from 'react'
import { FileText, AlertTriangle, CheckCircle, XCircle, Upload, Link, RefreshCw } from 'lucide-react'
import { useContractStore } from '@/shared/stores/contractStore'
import { useProjectStore } from '@/shared/stores'
import { contractCommands } from '@/services/tauri'
import { open } from '@tauri-apps/plugin-dialog'

export function ContractPanel() {
  const summary = useContractStore((s) => s.summary)
  const drift = useContractStore((s) => s.drift)
  const loading = useContractStore((s) => s.loading)
  const loadStatus = useContractStore((s) => s.loadStatus)
  const checkDrift = useContractStore((s) => s.checkDrift)
  const setSpec = useContractStore((s) => s.setSpec)
  const activeProject = useProjectStore((s) => s.activeProject)

  const [urlInput, setUrlInput] = useState('')
  const [importing, setImporting] = useState(false)
  const [showUrlInput, setShowUrlInput] = useState(false)

  useEffect(() => {
    if (!activeProject) return
    loadStatus(activeProject.id)
    checkDrift(activeProject.id)
  }, [activeProject, loadStatus, checkDrift])

  if (!activeProject) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-text-2">
        Select a project
      </div>
    )
  }

  async function handleImportFile() {
    const selected = await open({
      multiple: false,
      filters: [{ name: 'OpenAPI Spec', extensions: ['json', 'yaml', 'yml'] }],
    })
    if (selected) {
      setImporting(true)
      try {
        await setSpec(activeProject!.id, selected)
      } catch (e) {
        console.error('Failed to import spec:', e)
      }
      setImporting(false)
    }
  }

  async function handleImportUrl() {
    if (!urlInput.trim()) return
    setImporting(true)
    try {
      await contractCommands.importFromUrl(activeProject!.id, urlInput.trim())
      await loadStatus(activeProject!.id)
      setUrlInput('')
      setShowUrlInput(false)
    } catch (e) {
      console.error('Failed to import from URL:', e)
    }
    setImporting(false)
  }

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-2">
        <FileText size={16} className="text-accent" />
        <span className="text-[13px] font-semibold text-text-0">Contract Validation</span>
      </div>

      {drift && (
        <div className={`flex items-center gap-2 rounded border px-3 py-2 text-[12px] ${
          drift.status === 'unchanged' ? 'border-green/30 text-green' :
          drift.status === 'changed' ? 'border-yellow/30 text-yellow' :
          'border-red/30 text-red'
        }`}>
          {drift.status === 'unchanged' ? <CheckCircle size={14} /> :
           drift.status === 'changed' ? <AlertTriangle size={14} /> :
           <XCircle size={14} />}
          {drift.message}
        </div>
      )}

      {summary ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="grid flex-1 grid-cols-4 gap-2 text-center">
              <StatBox label="Passed" value={summary.passed} color="text-green" />
              <StatBox label="Failed" value={summary.failed} color="text-red" />
              <StatBox label="Warnings" value={summary.warnings} color="text-yellow" />
              <StatBox label="Skipped" value={summary.skipped} color="text-text-2" />
            </div>
          </div>

          <button
            onClick={() => loadStatus(activeProject.id)}
            disabled={loading}
            className="flex items-center gap-1.5 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-raised disabled:opacity-50"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            Validate Now
          </button>

          {summary.results.length > 0 && (
            <div className="space-y-1">
              {summary.results.slice(0, 20).map((r) => (
                <div key={r.request_id} className="flex items-center gap-2 rounded border border-border px-2 py-1 text-[13px]">
                  <span className={
                    r.status === 'pass' ? 'text-green' :
                    r.status === 'fail' ? 'text-red' :
                    r.status === 'warn' ? 'text-yellow' : 'text-text-2'
                  }>
                    {r.status}
                  </span>
                  <span className="flex-1 truncate text-text-1">{r.request_id.slice(0, 8)}</span>
                  <span className="text-text-2">{r.issues.length} issue(s)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : loading ? (
        <div className="text-[12px] text-text-2">Loading...</div>
      ) : (
        <div className="space-y-3">
          <div className="text-[12px] text-text-2">
            No contract spec imported. Set an OpenAPI spec to enable validation.
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleImportFile}
              disabled={importing}
              className="flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              <Upload size={12} />
              Import Spec
            </button>
            <button
              onClick={() => setShowUrlInput(!showUrlInput)}
              disabled={importing}
              className="flex items-center gap-1.5 rounded border border-border px-3 py-1.5 text-[12px] text-text-1 hover:bg-bg-raised disabled:opacity-50"
            >
              <Link size={12} />
              Import from URL
            </button>
          </div>

          {showUrlInput && (
            <div className="flex gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/openapi.json"
                className="flex-1 rounded border border-border bg-bg-raised px-2 py-1.5 text-[12px] text-text-0 placeholder:text-text-2 focus:border-accent focus:outline-none"
                spellCheck={false}
                onKeyDown={(e) => e.key === 'Enter' && handleImportUrl()}
              />
              <button
                onClick={handleImportUrl}
                disabled={!urlInput.trim() || importing}
                className="rounded bg-accent px-3 py-1.5 text-[12px] font-medium text-white hover:bg-accent/90 disabled:opacity-50"
              >
                Import
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function StatBox({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded border border-border p-2">
      <div className={`text-[16px] font-semibold font-variant-numeric:tabular-nums ${color}`}>{value}</div>
      <div className="text-[12px] text-text-2">{label}</div>
    </div>
  )
}
