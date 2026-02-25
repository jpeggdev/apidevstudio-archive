import { useState } from 'react'
import { useUiStore } from '@/shared/stores'
import { EndpointSidebar } from '@/features/endpoints/EndpointSidebar'
import { CreateEndpointDialog } from '@/features/endpoints/CreateEndpointDialog'

export function Sidebar() {
  const activeSection = useUiStore((s) => s.activeSection)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  return (
    <div className="flex h-full flex-col bg-bg-surface pt-2">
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
