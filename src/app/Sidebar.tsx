import { useState } from 'react'
import {
  Activity,
  Blocks,
  Cable,
  Disc,
  GitBranch,
  Variable,
  ArrowDownUp,
  TrainFrontTunnelIcon,
  Settings,
  ChevronDown,
  PanelLeft,
  Plus,
  Import,
  FileOutput,
  Pencil,
  Copy,
  Archive,
  ArchiveRestore,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/components/ui/tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'
import { useUiStore, useProjectStore } from '@/shared/stores'
import { useTunnelStore } from '@/shared/stores/tunnelStore'
import { useMcpStore } from '@/shared/stores/mcpStore'
import { useImportExportStore } from '@/shared/stores/importExportStore'
import { DeleteProjectDialog } from '@/features/projects/DeleteProjectDialog'
import type { SidebarSection } from '@/shared/stores'

interface NavItem {
  icon: LucideIcon
  section: SidebarSection
  label: string
}

const mainItems: NavItem[] = [
  { icon: Cable, section: 'endpoints', label: 'Endpoints' },
  { icon: Activity, section: 'feed', label: 'Request Feed' },
  { icon: Disc, section: 'recordings', label: 'Recordings' },
  { icon: GitBranch, section: 'flows', label: 'Flows' },
  { icon: Variable, section: 'environments', label: 'Environments' },
  { icon: ArrowDownUp, section: 'import-export', label: 'Import / Export' },
]

const bottomItems: NavItem[] = [
  { icon: Blocks, section: 'mcp-server', label: 'MCP Server' },
  { icon: TrainFrontTunnelIcon, section: 'tunnel', label: 'Tunnel' },
  { icon: Settings, section: 'settings', label: 'Settings' },
]

function ProjectDropdown() {
  const activeProject = useProjectStore((s) => s.activeProject)
  const projects = useProjectStore((s) => s.projects)
  const setActive = useProjectStore((s) => s.setActive)
  const duplicate = useProjectStore((s) => s.duplicate)
  const archive = useProjectStore((s) => s.archive)
  const unarchive = useProjectStore((s) => s.unarchive)
  const openImport = useImportExportStore((s) => s.openImport)
  const openExport = useImportExportStore((s) => s.openExport)
  const openProjectDialog = useUiStore((s) => s.openProjectDialog)
  const [deleteTarget, setDeleteTarget] = useState<typeof activeProject>(null)

  const activeProjects = projects.filter((p) => !p.archived)
  const archivedProjects = projects.filter((p) => p.archived)

  return (
    <>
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
          {activeProjects.map((project) => (
            <DropdownMenuItem
              key={project.id}
              onSelect={() => setActive(project.id)}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  project.is_running ? 'bg-green-500' : 'bg-text-3'
                }`}
              />
              <span className="truncate">{project.name}</span>
            </DropdownMenuItem>
          ))}
          {activeProject && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => openProjectDialog('edit', activeProject)}
              >
                <Pencil size={14} />
                <span>Edit Project</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => { duplicate(activeProject.id, `${activeProject.name} (Copy)`).catch(console.error) }}
              >
                <Copy size={14} />
                <span>Duplicate Project</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => { archive(activeProject.id).catch(console.error) }}
              >
                <Archive size={14} />
                <span>Archive Project</span>
              </DropdownMenuItem>
            </>
          )}
          {archivedProjects.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs text-text-3">Archived</DropdownMenuLabel>
              {archivedProjects.map((project) => (
                <DropdownMenuItem
                  key={project.id}
                  onSelect={() => { unarchive(project.id).catch(console.error) }}
                >
                  <ArchiveRestore size={14} />
                  <span className="truncate">{project.name}</span>
                </DropdownMenuItem>
              ))}
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => openProjectDialog('create')}
          >
            <Plus size={14} />
            <span>New Project</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={openImport}>
            <Import size={14} />
            <span>Import</span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={openExport} disabled={!activeProject}>
            <FileOutput size={14} />
            <span>Export Project</span>
          </DropdownMenuItem>
          {activeProject && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setDeleteTarget(activeProject)}
              >
                <Trash2 size={14} />
                <span>Delete Project</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteProjectDialog
        project={deleteTarget}
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
      />
    </>
  )
}

function CollapsedRailButton({ item }: { item: NavItem }) {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  const isActive = activeSection === item.section
  const Icon = item.icon
  const tunnelRunning = useTunnelStore((s) => s.isRunning)
  const mcpRunning = useMcpStore((s) => s.isRunning)
  const isServiceRunning =
    (item.section === 'tunnel' && tunnelRunning) ||
    (item.section === 'mcp-server' && mcpRunning)

  const runningLabel =
    item.section === 'tunnel' && tunnelRunning ? 'Tunnel - Running' :
    item.section === 'mcp-server' && mcpRunning ? 'MCP Server - Running' :
    null

  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={item.label}
          onClick={() => setActiveSection(item.section)}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            isServiceRunning
              ? `text-green ${isActive ? 'bg-accent-soft/50' : 'hover:brightness-110 hover:bg-bg-hover'}`
              : isActive
                ? 'text-accent bg-accent-soft/50'
                : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
          }`}
        >
          <Icon size={18} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {runningLabel ?? item.label}
      </TooltipContent>
    </Tooltip>
  )
}

function ExpandedNavItem({ item }: { item: NavItem }) {
  const activeSection = useUiStore((s) => s.activeSection)
  const setActiveSection = useUiStore((s) => s.setActiveSection)
  const isActive = activeSection === item.section
  const Icon = item.icon
  const tunnelRunning = useTunnelStore((s) => s.isRunning)
  const mcpRunning = useMcpStore((s) => s.isRunning)
  const isServiceRunning =
    (item.section === 'tunnel' && tunnelRunning) ||
    (item.section === 'mcp-server' && mcpRunning)

  const runningLabel =
    item.section === 'tunnel' && tunnelRunning ? 'Tunnel - Running' :
    item.section === 'mcp-server' && mcpRunning ? 'MCP Server - Running' :
    null

  return (
    <button
      type="button"
      onClick={() => setActiveSection(item.section)}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${
        isServiceRunning
          ? `text-green ${isActive ? 'bg-accent-soft/50' : 'hover:brightness-110 hover:bg-bg-hover'}`
          : isActive
            ? 'text-accent bg-accent-soft/50'
            : 'text-text-2 hover:text-text-0 hover:bg-bg-hover'
      }`}
    >
      <Icon size={16} className="shrink-0" />
      <span className="truncate">{runningLabel ?? item.label}</span>
    </button>
  )
}

function ExpandedSidebar() {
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
            <ExpandedNavItem key={item.section} item={item} />
          ))}
        </div>
        <div className="flex-1" />
        <div className="flex flex-col gap-0.5 border-t border-border pt-2 mt-2">
          {bottomItems.map((item) => (
            <ExpandedNavItem key={item.section} item={item} />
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

  return (
    <aside
      className={`flex shrink-0 flex-col border-r border-border bg-bg-surface transition-[width] duration-200 ${
        sidebarCollapsed ? 'w-12' : 'w-[220px]'
      }`}
    >
      {sidebarCollapsed ? <CollapsedSidebar /> : <ExpandedSidebar />}
    </aside>
  )
}
