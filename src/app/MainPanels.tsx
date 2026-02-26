import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/shared/components/ui/resizable"

import { useUiStore, useEndpointStore } from '@/shared/stores'
import { EndpointConfig } from '@/features/endpoints/EndpointConfig'
import { RequestFeed } from '@/features/feed/RequestFeed'
import { SidebarTrigger } from '@/shared/components/ui/sidebar'
import { Separator } from '@/shared/components/ui/separator'
import { UrlPill } from "@/shared/components/ui/url-pill"
import { ServerStatus } from '@/shared/components/ui/server-status'

// function ResizeHandle({ orientation = 'horizontal' }: { orientation?: 'horizontal' | 'vertical' }) {
//   const isHorizontal = orientation === 'horizontal'
//   return (
//     <ResizableHandle
//       className={`group relative flex items-center justify-center ${
//         isHorizontal ? 'w-px' : 'h-px'
//       }`}
//     >
//       <div
//         className={`bg-border group-hover:bg-accent group-data-resize-handle-active:bg-accent ${
//           isHorizontal ? 'h-full w-px' : 'h-px w-full'
//         }`}
//       />
//     </ResizableHandle>
//   )
// }

function PanelPlaceholder({ name }: { name: string }) {
  return (
    <div className="flex h-full items-center justify-center text-text-2">
      {name}
    </div>
  )
}

export function MainPanels() {
  const activeSection = useUiStore((s) => s.activeSection)
  const selectedEndpointId = useEndpointStore((s) => s.selectedEndpointId)

  const showEndpointConfig = activeSection === 'endpoints' && selectedEndpointId

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-11 shrink-0 items-center gap-3 px-4 bg-bg-surface">
        <SidebarTrigger />
        <Separator orientation="vertical" className="h-4" />
        <UrlPill />
        <div className="ml-auto">
          <ServerStatus />
        </div>
      </header>
      <ResizablePanelGroup orientation="horizontal">
      <ResizablePanel defaultSize={55} minSize={30}>
        <div className="h-full border-t border-border bg-bg-surface">
          <RequestFeed />
        </div>
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel defaultSize={45} minSize={25}>
        <ResizablePanelGroup orientation="vertical">
          <ResizablePanel defaultSize={60} minSize={20}>
            <div className="h-full border-t border-border bg-bg-surface">
              {showEndpointConfig ? <EndpointConfig /> : <PanelPlaceholder name="Inspector" />}
            </div>
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel defaultSize={40} minSize={15}>
            <div className="h-full border-t border-border bg-bg-surface">
              <PanelPlaceholder name="Terminal" />
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
    </ResizablePanelGroup>
    </div>
  )
}
