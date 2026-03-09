import { useProjectStore, useServerStore } from '@/shared/stores'
import { Loader2 } from 'lucide-react'

export function ServerStatus() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const { isRunning, starting, stopping, start, stop } = useServerStore()

  if (!activeProject) return null

  const busy = starting || stopping

  async function handleStart() {
    if (!activeProject) return
    await start(activeProject.id)
  }

  async function handleStop() {
    if (!activeProject) return
    await stop(activeProject.id)
  }

  return isRunning ? (
    <div className="flex items-center gap-2.5">
      <span className="flex items-center gap-[5px]">
        <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: 'var(--green)', animation: 'pulse 2s infinite' }} />
        <span className="text-[13px] text-green">Running</span>
      </span>
      <button
        className="rounded-[var(--radius)] bg-bg-raised px-2.5 py-1 font-sans text-[13px] text-red hover:bg-red-soft hover:text-red disabled:opacity-50"
        style={{ border: '1px solid rgba(248,113,113,.3)' }}
        onClick={handleStop}
        disabled={busy}
      >
        {stopping ? <Loader2 size={12} className="animate-spin" /> : 'Stop Server'}
      </button>
    </div>
  ) : (
    <button
      className="rounded-[var(--radius)] border border-border bg-bg-raised px-2.5 py-1 font-sans text-[13px] text-text-1 hover:border-border-active hover:text-text-0 disabled:opacity-50"
      onClick={handleStart}
      disabled={busy}
    >
      {starting ? <Loader2 size={12} className="animate-spin" /> : 'Start Server'}
    </button>
  )
}
