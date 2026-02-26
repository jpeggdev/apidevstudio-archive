import { useEffect } from 'react'
import { Play, Square, Trash2 } from 'lucide-react'
import { useMcpStore } from '@/shared/stores/mcpStore'

export function McpPanel() {
  const isRunning = useMcpStore((s) => s.isRunning)
  const port = useMcpStore((s) => s.port)
  const logs = useMcpStore((s) => s.logs)
  const loading = useMcpStore((s) => s.loading)
  const start = useMcpStore((s) => s.start)
  const stop = useMcpStore((s) => s.stop)
  const checkStatus = useMcpStore((s) => s.checkStatus)
  const loadLogs = useMcpStore((s) => s.loadLogs)
  const clearLogs = useMcpStore((s) => s.clearLogs)

  useEffect(() => {
    checkStatus()
    loadLogs()
  }, [checkStatus, loadLogs])

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2">
        <span className={`inline-block h-2 w-2 rounded-full ${isRunning ? 'bg-green' : 'bg-gray-500'}`} />
        <span className="text-[12px] font-medium text-text-0">MCP Server</span>
        <span className="text-[11px] text-text-2">:{port}</span>

        <div className="ml-auto flex gap-1">
          {isRunning ? (
            <button
              onClick={stop}
              disabled={loading}
              className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-red hover:bg-red/10 disabled:opacity-50"
            >
              <Square size={12} />
              Stop
            </button>
          ) : (
            <button
              onClick={() => start(port)}
              disabled={loading}
              className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-green hover:bg-green/10 disabled:opacity-50"
            >
              <Play size={12} />
              Start
            </button>
          )}
          <button
            onClick={clearLogs}
            className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-text-2 hover:bg-bg-hover hover:text-text-1"
            aria-label="Clear logs"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2 font-mono text-[11px]">
        {logs.length === 0 ? (
          <div className="p-4 text-center text-text-2">No logs</div>
        ) : (
          logs.map((entry, i) => (
            <div key={i} className="flex gap-2 py-0.5">
              <span className="shrink-0 text-text-2">{new Date(entry.timestamp).toLocaleTimeString()}</span>
              <span className={`shrink-0 uppercase ${
                entry.level === 'error' ? 'text-red' :
                entry.level === 'warn' ? 'text-yellow' : 'text-text-2'
              }`}>
                {entry.level}
              </span>
              <span className="text-text-1 break-all">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
