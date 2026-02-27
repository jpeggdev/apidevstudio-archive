import type { ReactNode } from 'react'
import { Minus, Maximize2, Minimize2, ExternalLink, PanelTopClose } from 'lucide-react'
import { useUiStore, type PanelId } from '@/shared/stores'

interface PanelWrapperProps {
  id: PanelId
  title: string
  icon?: ReactNode
  actions?: ReactNode
  dragHandle?: boolean
  children: ReactNode
}

export function PanelWrapper({ id, title, icon, actions, dragHandle, children }: PanelWrapperProps) {
  const mode = useUiStore((s) => s.panels[id].mode)
  const minimizePanel = useUiStore((s) => s.minimizePanel)
  const toggleMaximize = useUiStore((s) => s.toggleMaximize)
  const detachPanel = useUiStore((s) => s.detachPanel)
  const restorePanel = useUiStore((s) => s.restorePanel)

  const isDetached = mode === 'detached'
  const isMaximized = mode === 'maximized'

  const btnClass = 'inline-flex items-center justify-center size-6 rounded-md text-text-2 hover:bg-bg-hover hover:text-text-0'

  return (
    <div className="flex h-full flex-col">
      <header
        className={`flex items-center border-b border-border px-3 py-1.5${dragHandle ? ' panel-drag-handle cursor-grab' : ''}`}
      >
        <div className="flex items-center gap-1.5">
          {icon}
          <span className="text-[10px] font-semibold uppercase tracking-widest text-text-2">
            {title}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-0.5">
          {actions}

          <button
            type="button"
            className={btnClass}
            onClick={() => minimizePanel(id)}
            aria-label={`Minimize ${title}`}
          >
            <Minus className="size-3.5" />
          </button>

          <button
            type="button"
            className={btnClass}
            onClick={() => toggleMaximize(id)}
            aria-label={isMaximized ? `Restore ${title}` : `Maximize ${title}`}
          >
            {isMaximized ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>

          {isDetached ? (
            <button
              type="button"
              className={btnClass}
              onClick={() => restorePanel(id)}
              aria-label={`Dock ${title}`}
            >
              <PanelTopClose className="size-3.5" />
            </button>
          ) : (
            <button
              type="button"
              className={btnClass}
              onClick={() => detachPanel(id)}
              aria-label={`Detach ${title}`}
            >
              <ExternalLink className="size-3.5" />
            </button>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}
