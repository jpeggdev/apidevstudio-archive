import { useEffect, useState } from 'react'
import { FileText, AlertTriangle, CheckCircle, XCircle, Upload, Link, X } from 'lucide-react'
import { open } from '@tauri-apps/plugin-dialog'
import { useContractStore } from '@/shared/stores/contractStore'
import { useProjectStore } from '@/shared/stores'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'

export function ContractPanel() {
  const summary = useContractStore((s) => s.summary)
  const drift = useContractStore((s) => s.drift)
  const loading = useContractStore((s) => s.loading)
  const loadStatus = useContractStore((s) => s.loadStatus)
  const checkDrift = useContractStore((s) => s.checkDrift)
  const setSpec = useContractStore((s) => s.setSpec)
  const importFromUrl = useContractStore((s) => s.importFromUrl)
  const activeProject = useProjectStore((s) => s.activeProject)
  const reloadProjects = useProjectStore((s) => s.load)

  const [urlInput, setUrlInput] = useState('')
  const [importing, setImporting] = useState(false)
  const [showUrlInput, setShowUrlInput] = useState(false)

  async function handleSetSpec(projectId: string, specPath: string | null) {
    await setSpec(projectId, specPath)
    await reloadProjects()
  }

  async function handleImportUrl(projectId: string, url: string) {
    await importFromUrl(projectId, url)
    await reloadProjects()
  }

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

  const hasSpec = activeProject.settings.contract_spec_path || activeProject.settings.contract_spec_url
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

      <SpecImportSection
        projectId={activeProject.id}
        hasSpec={!!hasSpec}
        specPath={activeProject.settings.contract_spec_path}
        specUrl={activeProject.settings.contract_spec_url}
        onSetSpec={handleSetSpec}
        onImportUrl={handleImportUrl}
      />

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
      ) : !hasSpec ? null : (
        <div className="text-[12px] text-text-2">
          No validation results yet. Send requests to validate against the spec.
        </div>
      )}
    </div>
  )
}

function SpecImportSection({
  projectId,
  hasSpec,
  specPath,
  specUrl,
  onSetSpec,
  onImportUrl,
}: {
  projectId: string
  hasSpec: boolean
  specPath: string | null
  specUrl: string | null
  onSetSpec: (projectId: string, specPath: string | null) => Promise<void>
  onImportUrl: (projectId: string, url: string) => Promise<void>
}) {
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [url, setUrl] = useState('')
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFilePick() {
    const filePath = await open({
      filters: [{ name: 'OpenAPI Spec', extensions: ['json', 'yaml', 'yml'] }],
      multiple: false,
    })
    if (!filePath) return
    setError(null)
    setImporting(true)
    try {
      await onSetSpec(projectId, filePath as string)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setImporting(false)
    }
  }

  async function handleUrlImport() {
    if (!url.trim()) return
    setError(null)
    setImporting(true)
    try {
      await onImportUrl(projectId, url.trim())
      setShowUrlInput(false)
      setUrl('')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setImporting(false)
    }
  }

  async function handleRemoveSpec() {
    setError(null)
    try {
      await onSetSpec(projectId, null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  if (hasSpec) {
    const displayPath = specPath
      ? specPath.split('/').pop() ?? specPath
      : specUrl ?? 'Imported spec'

    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 rounded border border-border px-3 py-2 text-[12px]">
          <FileText size={14} className="shrink-0 text-text-2" />
          <span className="flex-1 truncate text-text-1" title={specPath ?? specUrl ?? undefined}>
            {displayPath}
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            className="text-text-2 hover:text-red"
            onClick={handleRemoveSpec}
            aria-label="Remove spec"
          >
            <X size={14} />
          </Button>
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-[12px] text-text-2">
        Import an OpenAPI spec to enable contract validation.
      </p>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={handleFilePick} disabled={importing}>
          <Upload size={14} />
          From File
        </Button>
        <Button size="sm" variant="outline" onClick={() => setShowUrlInput(!showUrlInput)} disabled={importing}>
          <Link size={14} />
          From URL
        </Button>
      </div>
      {showUrlInput && (
        <div className="flex gap-2">
          <Input
            className="h-7 text-[12px]"
            placeholder="https://example.com/openapi.json"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleUrlImport() }}
          />
          <Button size="sm" onClick={handleUrlImport} disabled={importing || !url.trim()}>
            {importing ? 'Importing...' : 'Import'}
          </Button>
        </div>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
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
