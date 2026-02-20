import {
  Radio,
  Globe,
  Disc,
  GitBranch,
  Variable,
  ArrowDownUp,
  Waypoints,
  Settings,
} from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/components/ui/tooltip'
import { useUiStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'

const sections: { id: SidebarSection; label: string; icon: typeof Radio }[] = [
  { id: 'feed', label: 'Feed', icon: Radio },
  { id: 'endpoints', label: 'Endpoints', icon: Globe },
  { id: 'recordings', label: 'Recordings', icon: Disc },
  { id: 'flows', label: 'Flows', icon: GitBranch },
  { id: 'environments', label: 'Environments', icon: Variable },
  { id: 'import-export', label: 'Import / Export', icon: ArrowDownUp },
  { id: 'tunnel', label: 'Tunnel', icon: Waypoints },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function ActivityRail() {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)

  return (
    <div className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-border bg-bg-inset py-2">
      <TooltipProvider delayDuration={300}>
        {sections.map(({ id, label, icon: Icon }) => {
          const active = activeSection === id
          return (
            <Tooltip key={id}>
              <TooltipTrigger asChild>
                <button
                  className={`flex h-8 w-8 items-center justify-center rounded ${
                    active
                      ? 'bg-accent text-accent-foreground'
                      : 'text-text-2 hover:bg-bg-hover hover:text-text-1'
                  }`}
                  onClick={() => setActiveSection(id)}
                  aria-label={label}
                >
                  <Icon size={18} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">{label}</TooltipContent>
            </Tooltip>
          )
        })}
      </TooltipProvider>
    </div>
  )
}
