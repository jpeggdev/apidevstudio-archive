import { Titlebar } from './Titlebar'
import { Sidebar } from './Sidebar'
import { MainPanels } from './MainPanels'
import { StatusBar } from './StatusBar'
import { ProjectDialog } from '@/features/projects/ProjectDialog'
import { useProjectStore, useUiStore } from '@/shared/stores'
import { useStatePersistence } from '@/shared/hooks/useStatePersistence'

export function AppShell() {
  const activeProjectId = useProjectStore((s) => s.activeProject?.id ?? null)
  useStatePersistence(activeProjectId)

  const projectDialog = useUiStore((s) => s.projectDialog)
  const closeProjectDialog = useUiStore((s) => s.closeProjectDialog)

  return (
    <div className="flex h-screen flex-col bg-bg-surface">
      <Titlebar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 min-w-0">
          <MainPanels />
        </main>
      </div>
      <StatusBar />
      <ProjectDialog
        open={projectDialog.open}
        mode={projectDialog.mode}
        project={projectDialog.project}
        onClose={closeProjectDialog}
      />
    </div>
  )
}
