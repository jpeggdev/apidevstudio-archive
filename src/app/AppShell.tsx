import { Titlebar } from './Titlebar'
import { ActivityRail } from './ActivityRail'
import { Sidebar } from './Sidebar'
import { MainPanels } from './MainPanels'
import { StatusBar } from './StatusBar'

export function AppShell() {
  return (
    <div className="h-full flex flex-col bg-bg-base">
      <Titlebar />
      <div className="flex flex-1 min-h-0">
        <ActivityRail />
        <Sidebar />
        <MainPanels />
      </div>
      <StatusBar />
    </div>
  )
}
