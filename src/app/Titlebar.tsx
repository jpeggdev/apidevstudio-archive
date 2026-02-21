import { getCurrentWindow } from '@tauri-apps/api/window'
import { useProjectStore } from '@/shared/stores'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'

const appWindow = getCurrentWindow()

export function Titlebar() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const projects = useProjectStore((s) => s.projects)
  const setActive = useProjectStore((s) => s.setActive)

  return (
    <div
      data-tauri-drag-region
      className="flex h-[38px] shrink-0 items-center justify-between border-b border-border bg-bg-inset px-3"
    >
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-text-2 hover:bg-bg-hover"
              aria-label="Project selector"
            >
              <span
                data-testid="server-status-dot"
                className={`h-2 w-2 rounded-full ${activeProject?.is_running ? 'bg-green-500' : 'bg-neutral-500'}`}
              />
              {activeProject ? (
                <>
                  <span>{activeProject.name}</span>
                  <span className="text-text-3">:{activeProject.port}</span>
                </>
              ) : (
                <span className="text-text-3">No project</span>
              )}
              <svg width="8" height="5" viewBox="0 0 8 5" fill="currentColor" className="ml-0.5">
                <path d="M0 0L4 5L8 0H0Z" />
              </svg>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {projects.map((project) => (
              <DropdownMenuItem
                key={project.id}
                onClick={() => setActive(project.id)}
              >
                <span
                  className={`mr-2 h-2 w-2 rounded-full ${project.is_running ? 'bg-green-500' : 'bg-neutral-500'}`}
                />
                {project.name}
                <span className="ml-auto pl-3 text-text-3">:{project.port}</span>
              </DropdownMenuItem>
            ))}
            {projects.length > 0 && <DropdownMenuSeparator />}
            <DropdownMenuItem onClick={() => {
              document.dispatchEvent(new CustomEvent('open-project-dialog', { detail: { mode: 'create' } }))
            }}>
              + New Project
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center gap-0.5">
        <button
          className="flex h-7 w-7 items-center justify-center rounded text-text-2 hover:bg-bg-hover"
          onClick={() => appWindow.minimize()}
          aria-label="Minimize"
        >
          <svg width="10" height="1" viewBox="0 0 10 1" fill="currentColor">
            <rect width="10" height="1" />
          </svg>
        </button>
        <button
          className="flex h-7 w-7 items-center justify-center rounded text-text-2 hover:bg-bg-hover"
          onClick={() => appWindow.toggleMaximize()}
          aria-label="Maximize"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="0.5" y="0.5" width="9" height="9" />
          </svg>
        </button>
        <button
          className="flex h-7 w-7 items-center justify-center rounded text-text-2 hover:bg-red-600 hover:text-white"
          onClick={() => appWindow.close()}
          aria-label="Close"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.2">
            <line x1="0" y1="0" x2="10" y2="10" />
            <line x1="10" y1="0" x2="0" y2="10" />
          </svg>
        </button>
      </div>
    </div>
  )
}
