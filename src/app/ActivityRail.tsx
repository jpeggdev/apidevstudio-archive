import {
  Radio,
  Globe,
  Disc,
  GitBranch,
  Variable,
  ArrowDownUp,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/components/ui/tooltip'
import { useUiStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'

interface NavItem {
  icon: LucideIcon
  section: SidebarSection
  label: string
}

const topItems: NavItem[] = [
  { icon: Radio, section: 'feed', label: 'Request Feed' },
  { icon: Globe, section: 'endpoints', label: 'Endpoints' },
  { icon: Disc, section: 'recordings', label: 'Recordings' },
  { icon: GitBranch, section: 'flows', label: 'Flows' },
  { icon: Variable, section: 'environments', label: 'Environments' },
  { icon: ArrowDownUp, section: 'import-export', label: 'Import / Export' },
]

const bottomItems: NavItem[] = [
  { icon: Globe, section: 'tunnel', label: 'Tunnel' },
  { icon: Settings, section: 'settings', label: 'Settings' },
]

function RailButton({ item }: { item: NavItem }) {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  const isActive = activeSection === item.section
  const Icon = item.icon

  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={item.label}
          onClick={() => setActiveSection(item.section)}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            isActive
              ? 'text-accent bg-accent-soft'
              : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
          }`}
        >
          <Icon size={18} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  )
}

export function ActivityRail() {
  return (
    <nav className="flex w-12 shrink-0 flex-col items-center border-r border-border bg-bg-base py-2">
      <div className="flex flex-col items-center gap-1">
        {topItems.map((item) => (
          <RailButton key={item.section} item={item} />
        ))}
      </div>
      <div className="flex-1" />
      <div className="flex flex-col items-center gap-1">
        {bottomItems.map((item) => (
          <RailButton key={item.section} item={item} />
        ))}
      </div>
    </nav>
  )
}
