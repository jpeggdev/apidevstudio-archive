import { useEffect, useRef } from 'react'
import { Titlebar } from './Titlebar'
import { Sidebar } from './Sidebar'
import { MainPanels } from './MainPanels'
import { StatusBar } from './StatusBar'
import { ProjectDialog } from '@/features/projects/ProjectDialog'
import { useProjectStore, useUiStore, useEndpointStore, useServerStore, useFeedStore, useRecordingStore, useEnvironmentStore, useFlowStore } from '@/shared/stores'
import { useStatePersistence } from '@/shared/hooks/useStatePersistence'

export function AppShell() {
  const activeProjectId = useProjectStore((s) => s.activeProject?.id ?? null)
  const prevProjectId = useRef(activeProjectId)
  useStatePersistence(activeProjectId)

  // Reload all project-scoped data when the active project changes
  useEffect(() => {
    if (!activeProjectId || activeProjectId === prevProjectId.current) {
      prevProjectId.current = activeProjectId
      return
    }
    prevProjectId.current = activeProjectId

    useServerStore.getState().checkStatus(activeProjectId)
    useEndpointStore.getState().loadEndpoints(activeProjectId)
    useFeedStore.getState().load(activeProjectId)
    useRecordingStore.getState().refresh(activeProjectId)
    useEnvironmentStore.getState().load(activeProjectId)
    useFlowStore.getState().load(activeProjectId)
  }, [activeProjectId])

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
