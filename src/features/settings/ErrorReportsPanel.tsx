import { useState, useEffect, useCallback } from 'react'
import { Trash2, Download, ChevronDown, ChevronRight } from 'lucide-react'
import { errorCommands } from '@/services/tauri'
import type { ErrorReportMetadata } from '@/services/tauri/errors'

export function ErrorReportsPanel() {
  const [reports, setReports] = useState<ErrorReportMetadata[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [expandedContent, setExpandedContent] = useState<string | null>(null)

  const loadReports = useCallback(async () => {
    try {
      const list = await errorCommands.list()
      setReports(list)
    } catch {
      // Ignore
    }
  }, [])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  async function toggleExpand(id: string) {
    if (expandedId === id) {
      setExpandedId(null)
      setExpandedContent(null)
      return
    }
    try {
      const content = await errorCommands.getContent(id, 'redacted')
      setExpandedId(id)
      setExpandedContent(content)
    } catch {
      setExpandedId(id)
      setExpandedContent('Failed to load report content')
    }
  }

  async function handleDelete(id: string) {
    await errorCommands.delete(id)
    setReports((r) => r.filter((x) => x.id !== id))
    if (expandedId === id) {
      setExpandedId(null)
      setExpandedContent(null)
    }
  }

  async function handleDeleteAll() {
    await errorCommands.deleteAll()
    setReports([])
    setExpandedId(null)
    setExpandedContent(null)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[12px] font-semibold uppercase text-text-2">Crash Reports</h3>
        {reports.length > 0 && (
          <button
            onClick={handleDeleteAll}
            className="flex items-center gap-1 text-[13px] text-red hover:underline"
          >
            <Trash2 size={11} />
            Delete All
          </button>
        )}
      </div>

      {reports.length === 0 ? (
        <p className="text-[12px] text-text-2">No crash reports</p>
      ) : (
        <div className="space-y-1">
          {reports.map((report) => (
            <div key={report.id} className="rounded border border-border">
              <button
                onClick={() => toggleExpand(report.id)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
              >
                {expandedId === report.id ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <span className="flex-1 truncate text-text-1">{report.message}</span>
                <span className="shrink-0 text-[12px] text-text-2">
                  {new Date(report.created_at).toLocaleDateString()}
                </span>
              </button>

              {expandedId === report.id && expandedContent && (
                <div className="border-t border-border px-3 py-2">
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[12px] text-text-2">
                    {expandedContent}
                  </pre>
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => handleDelete(report.id)}
                      className="flex items-center gap-1 text-[13px] text-red hover:underline"
                    >
                      <Trash2 size={11} />
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
