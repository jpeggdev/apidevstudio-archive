import { SidebarProvider } from '@/shared/components/ui/sidebar'
import { Titlebar } from './Titlebar'
import { AppSidebar } from './AppSidebar'
import { MainPanels } from './MainPanels'
import { StatusBar } from './StatusBar'

export function AppShell() {
  return (
    <div className="flex flex-col h-screen">
      <Titlebar />
      <SidebarProvider style={{"--sidebar-width": "19rem",} as React.CSSProperties} className='flex-1 min-h-0'>
        <AppSidebar />
        <main className="flex-1 min-w-0">
          <MainPanels />
        </main>
      </SidebarProvider>
      <StatusBar />
    </div>
  )
}
