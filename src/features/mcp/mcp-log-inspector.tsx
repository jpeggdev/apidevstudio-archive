import { useEffect } from 'react'
import { Trash2, RefreshCw } from 'lucide-react'
import { useMcpStore } from '@/shared/stores/mcpStore'

export function McpLogInspector() {
  const logs = useMcpStore((s) => s.logs)
  const loadLogs = useMcpStore((s) => s.loadLogs)
  const clearLogs = useMcpStore((s) => s.clearLogs)

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-3 py-1.5">
        <span className="text-[13px] text-text-2">
          {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
        </span>
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={() => loadLogs()}
            className="flex items-center justify-center rounded p-1 text-text-2 hover:bg-bg-hover hover:text-text-0"
            aria-label="Refresh logs"
          >
            <RefreshCw size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={clearLogs}
            className="flex items-center justify-center rounded p-1 text-text-2 hover:bg-bg-hover hover:text-text-0"
            aria-label="Clear logs"
          >
            <Trash2 size={12} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2 font-mono text-[13px]">
        {logs.length === 0 ? (
          <div className="p-4 text-center text-text-2">No logs</div>
        ) : (
          logs.map((entry, i) => (
            <div key={i} className="flex gap-2 py-0.5">
              <span className="shrink-0 text-text-2">
                {new Date(entry.timestamp).toLocaleTimeString()}
              </span>
              <span
                className={`shrink-0 uppercase ${
                  entry.level === 'error'
                    ? 'text-red'
                    : entry.level === 'warn'
                      ? 'text-yellow'
                      : 'text-text-2'
                }`}
              >
                {entry.level}
              </span>
              <span className="min-w-0 break-all text-text-1">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
