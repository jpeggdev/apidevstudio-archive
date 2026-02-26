import { useEffect } from 'react'
import { Globe, Play, Square, Copy } from 'lucide-react'
import { useTunnelStore } from '@/shared/stores/tunnelStore'
import { useProjectStore, useServerStore } from '@/shared/stores'
import type { TunnelProvider } from '@/services/tauri/tunnel'

export function TunnelPanel() {
  const isRunning = useTunnelStore((s) => s.isRunning)
  const publicUrl = useTunnelStore((s) => s.publicUrl)
  const provider = useTunnelStore((s) => s.provider)
  const availableProviders = useTunnelStore((s) => s.availableProviders)
  const loading = useTunnelStore((s) => s.loading)
  const start = useTunnelStore((s) => s.start)
  const stop = useTunnelStore((s) => s.stop)
  const detectProviders = useTunnelStore((s) => s.detectProviders)
  const activeProject = useProjectStore((s) => s.activeProject)
  const serverPort = useServerStore((s) => s.port)

  useEffect(() => {
    detectProviders()
  }, [detectProviders])

  function handleStart(p: TunnelProvider) {
    if (!activeProject || !serverPort) return
    start(activeProject.id, serverPort, p)
  }

  function handleStop() {
    if (!activeProject) return
    stop(activeProject.id)
  }

  function copyUrl() {
    if (publicUrl) navigator.clipboard.writeText(publicUrl)
  }

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-2">
        <Globe size={16} className={isRunning ? 'text-green' : 'text-text-2'} />
        <span className="text-[13px] font-semibold text-text-0">Tunnel</span>
        {isRunning && provider && (
          <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] text-accent">{provider}</span>
        )}
      </div>

      {isRunning && publicUrl && (
        <div className="flex items-center gap-2 rounded border border-border bg-bg-raised px-3 py-2">
          <span className="flex-1 truncate font-mono text-[12px] text-accent">{publicUrl}</span>
          <button
            onClick={copyUrl}
            className="text-text-2 hover:text-text-1"
            aria-label="Copy URL"
          >
            <Copy size={14} />
          </button>
        </div>
      )}

      {isRunning ? (
        <button
          onClick={handleStop}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded bg-red/10 px-3 py-2 text-[12px] text-red hover:bg-red/20 disabled:opacity-50"
        >
          <Square size={14} />
          Stop Tunnel
        </button>
      ) : (
        <div className="space-y-2">
          {availableProviders.length === 0 ? (
            <p className="text-[12px] text-text-2">
              No tunnel providers detected. Install cloudflared, ngrok, or localtunnel.
            </p>
          ) : (
            availableProviders.map((p) => (
              <button
                key={p}
                onClick={() => handleStart(p)}
                disabled={loading || !activeProject}
                className="flex w-full items-center gap-2 rounded border border-border px-3 py-2 text-[12px] text-text-1 hover:border-accent hover:text-accent disabled:opacity-50"
              >
                <Play size={14} />
                Start with {p}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
