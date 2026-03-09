import { getCurrentWindow } from '@tauri-apps/api/window'

const appWindow = getCurrentWindow()

export function Titlebar() {
  return (
    <div
      data-tauri-drag-region
      className="flex h-11 shrink-0 items-center border-b border-border bg-bg-surface px-3"
    >
      <span className="select-none text-[13px] font-semibold tracking-widest text-accent">
        API DEV STUDIO
      </span>
      <div className="ml-auto flex items-center gap-0.5">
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
