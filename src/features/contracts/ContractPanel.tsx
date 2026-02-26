import { useEffect } from 'react'
import { FileText, AlertTriangle, CheckCircle, XCircle } from 'lucide-react'
import { useContractStore } from '@/shared/stores/contractStore'
import { useProjectStore } from '@/shared/stores'

export function ContractPanel() {
  const summary = useContractStore((s) => s.summary)
  const drift = useContractStore((s) => s.drift)
  const loading = useContractStore((s) => s.loading)
  const loadStatus = useContractStore((s) => s.loadStatus)
  const checkDrift = useContractStore((s) => s.checkDrift)
  const activeProject = useProjectStore((s) => s.activeProject)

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
          <div className="grid grid-cols-4 gap-2 text-center">
            <StatBox label="Passed" value={summary.passed} color="text-green" />
            <StatBox label="Failed" value={summary.failed} color="text-red" />
            <StatBox label="Warnings" value={summary.warnings} color="text-yellow" />
            <StatBox label="Skipped" value={summary.skipped} color="text-text-2" />
          </div>

          {summary.results.length > 0 && (
            <div className="space-y-1">
              {summary.results.slice(0, 20).map((r) => (
                <div key={r.request_id} className="flex items-center gap-2 rounded border border-border px-2 py-1 text-[11px]">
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
        <div className="text-[12px] text-text-2">
          No contract spec imported. Set an OpenAPI spec to enable validation.
        </div>
      )}
    </div>
  )
}

function StatBox({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded border border-border p-2">
      <div className={`text-[16px] font-semibold font-variant-numeric:tabular-nums ${color}`}>{value}</div>
      <div className="text-[10px] text-text-2">{label}</div>
    </div>
  )
}
