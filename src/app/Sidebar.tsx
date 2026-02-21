import { useState } from 'react'
import { useUiStore } from '@/shared/stores'
import { EndpointSidebar } from '@/features/endpoints/EndpointSidebar'
import { CreateEndpointDialog } from '@/features/endpoints/CreateEndpointDialog'

export function Sidebar() {
  const activeSection = useUiStore((s) => s.activeSection)
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  if (sidebarCollapsed) return null

  return (
    <div className="flex w-[220px] shrink-0 flex-col border-r border-border bg-bg-base">
      <div className="flex h-10 shrink-0 items-center px-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-2">
          {activeSection}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {activeSection === 'endpoints' && (
          <EndpointSidebar onCreateClick={() => setCreateDialogOpen(true)} />
        )}
      </div>
      <CreateEndpointDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  )
}
