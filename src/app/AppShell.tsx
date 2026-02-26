import { Titlebar } from './Titlebar'
import { ActivityRail } from './ActivityRail'
import { ContentSidebar } from './ContentSidebar'
import { MainPanels } from './MainPanels'
import { StatusBar } from './StatusBar'
import { useProjectStore } from '@/shared/stores'
import { useStatePersistence } from '@/shared/hooks/useStatePersistence'

export function AppShell() {
  const activeProjectId = useProjectStore((s) => s.activeProject?.id ?? null)
  useStatePersistence(activeProjectId)

  return (
    <div className="flex h-screen flex-col bg-bg-base">
      <Titlebar />
      <div className="flex flex-1 min-h-0">
        <ActivityRail />
        <ContentSidebar />
        <main className="flex-1 min-w-0">
          <MainPanels />
        </main>
      </div>
      <StatusBar />
    </div>
  )
}
