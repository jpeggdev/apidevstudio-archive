import type { ReactNode } from 'react'
import { Minus } from 'lucide-react'
import { useUiStore, type PanelId } from '@/shared/stores'

interface PanelWrapperProps {
  id: PanelId
  title: string
  icon?: ReactNode
  actions?: ReactNode
  children: ReactNode
}

export function PanelWrapper({ id, title, icon, actions, children }: PanelWrapperProps) {
  const minimizePanel = useUiStore((s) => s.minimizePanel)

  const btnClass = 'inline-flex items-center justify-center size-6 rounded-md text-text-2 hover:bg-bg-hover hover:text-text-0'

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center border-b border-border px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          {icon}
          <span className="text-[12px] font-semibold uppercase tracking-widest text-text-2">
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
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
    </div>
  )
}
