import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/shared/components/ui/resizable"
import { Titlebar } from './Titlebar'
import { ActivityRail } from './ActivityRail'
import { Sidebar } from './Sidebar'
import { MainPanels } from './MainPanels'
import { StatusBar } from './StatusBar'
import { useUiStore } from '@/shared/stores'

export function AppShell() {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)

  return (
    <div className="h-full flex flex-col bg-bg-base">
      <Titlebar />
      <div className="flex flex-1 min-h-0">
        <ActivityRail />
        <ResizablePanelGroup orientation="horizontal" className="flex-1">
          <ResizablePanel
            collapsible
            collapsedSize={0}
            defaultSize="15%"
            minSize="10%"
            maxSize="25%"
            className={sidebarCollapsed ? 'hidden' : ''}
          >
            <Sidebar />
          </ResizablePanel>
          {!sidebarCollapsed && <ResizableHandle />}
          <ResizablePanel minSize="40%">
            <MainPanels />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
      <StatusBar />
    </div>
  )
}
