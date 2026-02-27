import { useState } from 'react'
import {
  Cable,
  Disc,
  GitBranch,
  Variable,
  ArrowDownUp,
  TrainFrontTunnelIcon,
  Settings,
  ChevronDown,
  ChevronRight,
  PanelLeft,
  Plus,
  type LucideIcon,
} from 'lucide-react'
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/components/ui/tooltip'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/shared/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'
import { useUiStore, useProjectStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'
import { EndpointSidebar } from '@/features/endpoints/EndpointSidebar'
import { CreateEndpointDialog } from '@/features/endpoints/CreateEndpointDialog'

interface NavItem {
  icon: LucideIcon
  section: SidebarSection
  label: string
  hasContent?: boolean
}

const mainItems: NavItem[] = [
  { icon: Cable, section: 'endpoints', label: 'Endpoints', hasContent: true },
  { icon: Disc, section: 'recordings', label: 'Recordings' },
  { icon: GitBranch, section: 'flows', label: 'Flows' },
  { icon: Variable, section: 'environments', label: 'Environments' },
  { icon: ArrowDownUp, section: 'import-export', label: 'Import / Export' },
]

const bottomItems: NavItem[] = [
  { icon: TrainFrontTunnelIcon, section: 'tunnel', label: 'Tunnel' },
  { icon: Settings, section: 'settings', label: 'Settings' },
]

function ProjectDropdown() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const projects = useProjectStore((s) => s.projects)
  const setActive = useProjectStore((s) => s.setActive)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-bg-hover"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              activeProject?.is_running ? 'bg-green-500' : 'bg-text-3'
            }`}
          />
          <span className="truncate font-medium">
            {activeProject?.name ?? 'No project'}
          </span>
          <ChevronDown size={14} className="ml-auto shrink-0 text-text-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[200px]">
        {projects.map((project) => (
          <DropdownMenuItem
            key={project.id}
            onClick={() => setActive(project.id)}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                project.is_running ? 'bg-green-500' : 'bg-text-3'
              }`}
            />
            <span className="truncate">{project.name}</span>
          </DropdownMenuItem>
        ))}
        {projects.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem
          onClick={() => {
            document.dispatchEvent(
              new CustomEvent('open-project-dialog', { detail: { mode: 'create' } })
            )
          }}
        >
          <Plus size={14} />
          <span>New Project</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function CollapsedRailButton({ item }: { item: NavItem }) {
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
              ? 'text-accent bg-accent-soft/50'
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

function ExpandedNavItem({
  item,
  onCreateEndpoint,
}: {
  item: NavItem
  onCreateEndpoint: () => void
}) {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  const isActive = activeSection === item.section
  const Icon = item.icon

  if (item.hasContent) {
    return (
      <Collapsible open={isActive}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            onClick={() => setActiveSection(item.section)}
            className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${
              isActive
                ? 'text-accent bg-accent-soft/50'
                : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
            }`}
          >
            <Icon size={16} className="shrink-0" />
            <span className="truncate">{item.label}</span>
            {isActive ? (
              <ChevronDown size={14} className="ml-auto shrink-0" />
            ) : (
              <ChevronRight size={14} className="ml-auto shrink-0" />
            )}
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="ml-1">
            {item.section === 'endpoints' && (
              <EndpointSidebar onCreateClick={onCreateEndpoint} />
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setActiveSection(item.section)}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${
        isActive
          ? 'text-accent bg-accent-soft/50'
          : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
      }`}
    >
      <Icon size={16} className="shrink-0" />
      <span className="truncate">{item.label}</span>
    </button>
  )
}

function ExpandedSidebar({ onCreateEndpoint }: { onCreateEndpoint: () => void }) {
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)

  return (
    <>
      <div className="flex items-center border-b border-border px-2 py-2">
        <div className="min-w-0 flex-1">
          <ProjectDropdown />
        </div>
        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={toggleSidebar}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-text-2 hover:text-text-0 hover:bg-bg-hover transition-colors"
        >
          <PanelLeft size={16} />
        </button>
      </div>
      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 py-2">
        <div className="flex flex-col gap-0.5">
          {mainItems.map((item) => (
            <ExpandedNavItem
              key={item.section}
              item={item}
              onCreateEndpoint={onCreateEndpoint}
            />
          ))}
        </div>
        <div className="flex-1" />
        <div className="flex flex-col gap-0.5 border-t border-border pt-2 mt-2">
          {bottomItems.map((item) => (
            <ExpandedNavItem
              key={item.section}
              item={item}
              onCreateEndpoint={onCreateEndpoint}
            />
          ))}
        </div>
      </nav>
    </>
  )
}

function CollapsedSidebar() {
  return (
    <nav className="flex flex-1 flex-col items-center py-2">
      <div className="flex flex-col items-center gap-1">
        {mainItems.map((item) => (
          <CollapsedRailButton key={item.section} item={item} />
        ))}
      </div>
      <div className="flex-1" />
      <div className="flex flex-col items-center gap-1">
        {bottomItems.map((item) => (
          <CollapsedRailButton key={item.section} item={item} />
        ))}
      </div>
    </nav>
  )
}

export function Sidebar() {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  return (
    <aside
      className={`flex shrink-0 flex-col border-r border-border bg-bg-surface transition-[width] duration-200 ${
        sidebarCollapsed ? 'w-12' : 'w-[220px]'
      }`}
    >
      {sidebarCollapsed ? (
        <CollapsedSidebar />
      ) : (
        <ExpandedSidebar onCreateEndpoint={() => setCreateDialogOpen(true)} />
      )}
      <CreateEndpointDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </aside>
  )
}
