import { useEffect, useState } from 'react'
import { Check, Copy, Square, Play } from 'lucide-react'
import { useMcpStore } from '@/shared/stores/mcpStore'
import { useSettingsStore } from '@/shared/stores'
import { Button } from '@/shared/components/ui/button'

export function McpMainView() {
  const isRunning = useMcpStore((s) => s.isRunning)
  const port = useMcpStore((s) => s.port)
  const loading = useMcpStore((s) => s.loading)
  const start = useMcpStore((s) => s.start)
  const stop = useMcpStore((s) => s.stop)
  const checkStatus = useMcpStore((s) => s.checkStatus)
  const settingsPort = useSettingsStore((s) => s.settings?.mcp_port ?? 3100)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    checkStatus()
  }, [checkStatus])

  const sseUrl = `http://localhost:${port}/sse`

  if (isRunning) {
    return (
      <div className="flex h-full items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-bg-raised p-6">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-green" />
            <span className="text-[13px] font-semibold text-text-0">Running</span>
          </div>

          <p className="text-[13px] text-text-2">
            Port {port}
          </p>

          <div className="flex items-center gap-2 rounded border border-border bg-bg-raised px-3 py-2">
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-accent">
              {sseUrl}
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(sseUrl)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
              className={`shrink-0 ${copied ? 'text-green' : 'text-text-2 hover:text-text-0'}`}
              aria-label="Copy SSE URL"
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            </button>
          </div>

          <Button
            variant="destructive"
            size="sm"
            onClick={stop}
            disabled={loading}
          >
            <Square size={14} aria-hidden="true" />
            Stop MCP Server
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-text-0">MCP Server</h3>
          <p className="text-[13px] text-text-2">
            Expose your mock endpoints as MCP tools via Server-Sent Events.
            Connect any MCP-compatible client to interact with your API mocks.
          </p>
          <p className="text-[13px] text-text-2">
            Port {settingsPort}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => start(settingsPort)}
            disabled={loading}
          >
            <Play size={14} aria-hidden="true" />
            Start MCP Server
          </Button>
        </section>
      </div>
    </div>
  )
}
