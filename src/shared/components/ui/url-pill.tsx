import { useState } from 'react'
import { useProjectStore, useServerStore } from '@/shared/stores'
import { useEnvironmentStore } from '@/shared/stores/environmentStore'

export function UrlPill() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const isRunning = useServerStore((s) => s.isRunning)
  const serverPort = useServerStore((s) => s.port)
  const activeEnvId = useEnvironmentStore((s) => s.activeEnvironmentId)
  const activeEnv = useEnvironmentStore((s) =>
    s.environments.find((e) => e.id === s.activeEnvironmentId)
  )
  const [copied, setCopied] = useState(false)

  const url = activeProject && isRunning
    ? `http://localhost:${serverPort ?? activeProject.port}`
    : null

  function copyUrl() {
    if (!url) return
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      {activeProject && (
        <span className="text-[12px] font-medium text-text-0">{activeProject.name}</span>
      )}
      {url ? (
        <button
          className="flex items-center gap-1.5 rounded-[var(--radius)] border border-border bg-bg-raised px-2.5 py-[3px] font-mono text-[13px] text-text-0 transition-[border-color] duration-150 hover:border-accent"
          onClick={copyUrl}
        >
          {url}
          <span className={`font-sans text-[12px] ${copied ? "text-green" : "text-text-2"}`}>
            {copied ? 'Copied!' : 'Click to copy'}
          </span>
        </button>
      ) : (
        <span className="rounded-[var(--radius)] border border-border bg-bg-raised px-2.5 py-[3px] font-mono text-[13px] text-text-2">
          :{activeProject?.port ?? '—'} (stopped)
        </span>
      )}
      {activeEnv && (
        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[12px] font-semibold tracking-wide text-accent">
          {activeEnv.name}
        </span>
      )}
    </>
  )
}
