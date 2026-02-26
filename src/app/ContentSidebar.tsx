import { useState } from 'react'
import { ChevronDown, Plus } from 'lucide-react'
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

const SECTION_TITLES: Record<SidebarSection, string> = {
  feed: 'REQUEST FEED',
  endpoints: 'ENDPOINTS',
  recordings: 'RECORDINGS',
  flows: 'FLOWS',
  environments: 'ENVIRONMENTS',
  'import-export': 'IMPORT / EXPORT',
  tunnel: 'TUNNEL',
  settings: 'SETTINGS',
}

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

function SectionContent({
  section,
  onCreateEndpoint,
}: {
  section: SidebarSection
  onCreateEndpoint: () => void
}) {
  if (section === 'endpoints') {
    return <EndpointSidebar onCreateClick={onCreateEndpoint} />
  }

  return (
    <div className="flex items-center justify-center py-8 text-xs text-text-3">
      {SECTION_TITLES[section]} coming soon
    </div>
  )
}

export function ContentSidebar() {
  const activeSection = useUiStore((s) => s.activeSection)
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  return (
    <div
      className={`flex shrink-0 flex-col overflow-hidden border-r border-border bg-bg-surface transition-[width] duration-200 ${
        sidebarCollapsed ? 'w-0 border-r-0' : 'w-[220px]'
      }`}
    >
      <div className="border-b border-border px-2 py-2">
        <ProjectDropdown />
      </div>
      <div className="px-3 py-2">
        <span className="text-[10px] uppercase tracking-wider text-text-2">
          {SECTION_TITLES[activeSection]}
        </span>
      </div>
      <div className="min-h-0 flex-1">
        <SectionContent
          section={activeSection}
          onCreateEndpoint={() => setCreateDialogOpen(true)}
        />
      </div>
      <CreateEndpointDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  )
}
