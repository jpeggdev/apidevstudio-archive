import { useProjectStore } from '@/shared/stores'
import { serverCommands } from '@/services/tauri/server'
import { projectCommands } from '@/services/tauri/projects'

export function ServerStatus() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const load = useProjectStore((s) => s.load)

  if (!activeProject) return null

  const isRunning = activeProject.is_running

  async function startServer() {
    if (!activeProject) return
    await serverCommands.start(activeProject.id)
    await projectCommands.updateRunningStatus(activeProject.id, true)
    await load()
  }

  async function stopServer() {
    if (!activeProject) return
    await serverCommands.stop(activeProject.id)
    await projectCommands.updateRunningStatus(activeProject.id, false)
    await load()
  }

  return isRunning ? (
    <div className="flex items-center gap-2.5">
      <span className="flex items-center gap-[5px]">
        <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: 'var(--green)', animation: 'pulse 2s infinite' }} />
        <span className="text-[11px] text-green">Running</span>
      </span>
      <button
        className="rounded-[var(--radius)] bg-bg-raised px-2.5 py-1 font-sans text-[11px] text-red hover:bg-red-soft hover:text-red"
        style={{ border: '1px solid rgba(248,113,113,.3)' }}
        onClick={stopServer}
      >
        Stop Server
      </button>
    </div>
  ) : (
    <button
      className="rounded-[var(--radius)] border border-border bg-bg-raised px-2.5 py-1 font-sans text-[11px] text-text-1 hover:border-border-active hover:text-text-0"
      onClick={startServer}
    >
      Start Server
    </button>
  )
}
