import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Square, Play, Download, Loader2 } from 'lucide-react'
import { openUrl } from '@tauri-apps/plugin-opener'
import { useTunnelStore } from '@/shared/stores/tunnelStore'
import { useProjectStore } from '@/shared/stores'
import { Button } from '@/shared/components/ui/button'

export function TunnelMainView() {
  const isRunning = useTunnelStore((s) => s.isRunning)
  const publicUrl = useTunnelStore((s) => s.publicUrl)
  const provider = useTunnelStore((s) => s.provider)
  const availableProviders = useTunnelStore((s) => s.availableProviders)
  const loading = useTunnelStore((s) => s.loading)
  const downloading = useTunnelStore((s) => s.downloading)
  const cloudflaredDownloaded = useTunnelStore((s) => s.cloudflaredDownloaded)
  const start = useTunnelStore((s) => s.start)
  const stop = useTunnelStore((s) => s.stop)
  const detectProviders = useTunnelStore((s) => s.detectProviders)
  const checkCloudflaredDownloaded = useTunnelStore((s) => s.checkCloudflaredDownloaded)
  const downloadAndStart = useTunnelStore((s) => s.downloadAndStart)
  const activeProject = useProjectStore((s) => s.activeProject)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    detectProviders()
    checkCloudflaredDownloaded()
  }, [detectProviders, checkCloudflaredDownloaded])

  const ngrokAvailable = availableProviders.includes('ngrok')
  const cloudflaredAvailable = availableProviders.includes('cloudflared')
  const canStart = !!activeProject && !loading

  function handleStartCloudflared() {
    if (!activeProject) return
    if (cloudflaredDownloaded || cloudflaredAvailable) {
      start(activeProject.id, activeProject.port, 'cloudflared')
    } else {
      downloadAndStart(activeProject.id, activeProject.port)
    }
  }

  function handleStartNgrok() {
    if (!activeProject) return
    start(activeProject.id, activeProject.port, 'ngrok')
  }

  function handleStop() {
    if (!activeProject) return
    stop(activeProject.id)
  }

  if (isRunning) {
    return (
      <div className="flex h-full items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-bg-raised p-6">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-green" />
            <span className="text-[13px] font-semibold text-text-0">Running</span>
            {provider && (
              <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                {provider}
              </span>
            )}
          </div>

          {publicUrl && (
            <div className="flex items-center gap-2 rounded border border-border bg-bg-raised px-3 py-2">
              <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-accent">
                {publicUrl}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(publicUrl)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
                className={`shrink-0 ${copied ? 'text-green' : 'text-text-2 hover:text-text-0'}`}
                aria-label="Copy URL"
              >
                {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={() => openUrl(publicUrl)}
                className="shrink-0 text-text-2 hover:text-text-0"
                aria-label="Open in browser"
              >
                <ExternalLink size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          {activeProject && (
            <p className="text-[11px] text-text-2">
              Port {activeProject.port}
            </p>
          )}

          <Button
            variant="destructive"
            size="sm"
            onClick={handleStop}
            disabled={loading}
          >
            <Square size={14} aria-hidden="true" />
            Stop Tunnel
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        {/* Cloudflared */}
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-text-0">Cloudflared</h3>
            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
              Recommended
            </span>
          </div>
          <p className="text-[11px] text-text-2">
            Free, no account needed. We'll download it for you.
          </p>
          {downloading ? (
            <Button variant="outline" size="sm" disabled>
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              Downloading\u2026
            </Button>
          ) : cloudflaredDownloaded || cloudflaredAvailable ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartCloudflared}
              disabled={!canStart}
            >
              <Play size={14} aria-hidden="true" />
              Start Tunnel
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartCloudflared}
              disabled={!canStart}
            >
              <Download size={14} aria-hidden="true" />
              Download & Start
            </Button>
          )}
        </section>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[11px] text-text-3">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        {/* Ngrok */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-text-0">Ngrok</h3>
          <p className="text-[11px] text-text-2">
            Use your existing ngrok installation.
          </p>
          {ngrokAvailable ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleStartNgrok}
              disabled={!canStart}
            >
              <Play size={14} aria-hidden="true" />
              Start Tunnel
            </Button>
          ) : (
            <p className="text-[11px] text-text-3">
              Not detected -- install ngrok and ensure it's on your PATH.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
