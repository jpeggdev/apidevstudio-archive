import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/components/ui/tooltip'
import { useUiStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'

type NavItem = { id: SidebarSection; label: string; icon: string }

const topSections: NavItem[] = [
  { id: 'feed', label: 'Request Feed', icon: '▤' },
  { id: 'endpoints', label: 'Endpoints', icon: '⊞' },
  { id: 'recordings', label: 'Recordings', icon: '⏺' },
  { id: 'flows', label: 'Flows', icon: '⇶' },
  { id: 'environments', label: 'Environments', icon: '{}' },
  { id: 'import-export', label: 'Import / Export', icon: '⇅' },
]

const bottomSections: NavItem[] = [
  { id: 'tunnel', label: 'Tunnel', icon: '⚡' },
  { id: 'settings', label: 'Settings', icon: '⚙' },
]

function NavButton({ item, active, colorClass, onClick }: { item: NavItem; active: boolean; colorClass?: string; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          className={`flex h-10 w-10 items-center justify-center rounded text-[16px] leading-none ${
            active
              ? 'bg-accent text-accent-foreground'
              : `${colorClass ?? 'text-text-2'} hover:bg-bg-hover hover:text-text-1`
          }`}
          onClick={onClick}
          aria-label={item.label}
        >
          {item.icon}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  )
}

export function ActivityRail() {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  // TODO: replace with real tunnel state (e.g. useTunnelStore(s => s.isConnected))
  const isTunnelActive = false

  return (
    <div className="flex w-12 shrink-0 flex-col items-center border-r border-border bg-bg-surface py-2">
      <TooltipProvider delayDuration={300}>
        <div className="flex flex-col items-center gap-1">
          {topSections.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              active={activeSection === item.id}
              onClick={() => setActiveSection(item.id)}
            />
          ))}
        </div>
        <div className="mt-auto flex flex-col items-center gap-1">
          {bottomSections.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              active={activeSection === item.id}
              colorClass={item.id === 'tunnel' && isTunnelActive ? 'text-yellow' : undefined}
              onClick={() => setActiveSection(item.id)}
            />
          ))}
        </div>
      </TooltipProvider>
    </div>
  )
}
