import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/shared/components/ui/resizable"
import { useUiStore, useEndpointStore, type PanelId, type PanelMode } from '@/shared/stores'
import { PanelWrapper } from '@/shared/components/PanelWrapper'
import { EndpointConfig } from '@/features/endpoints/EndpointConfig'
import { RequestFeed } from '@/features/feed/RequestFeed'
import { InspectorPanel } from '@/features/inspector/InspectorPanel'
import { TerminalPanel } from '@/features/terminal/TerminalPanel'
import { UrlPill } from "@/shared/components/ui/url-pill"
import { ServerStatus } from '@/shared/components/ui/server-status'

function MainViewContent() {
  const activeSection = useUiStore((s) => s.activeSection)
  const selectedEndpointId = useEndpointStore((s) => s.selectedEndpointId)

  if (activeSection === 'endpoints' && selectedEndpointId) {
    return <EndpointConfig />
  }
  if (activeSection === 'feed') {
    return <RequestFeed />
  }
  return (
    <div className="flex h-full items-center justify-center text-[12px] text-text-2">
      {activeSection.charAt(0).toUpperCase() + activeSection.slice(1)}
    </div>
  )
}

function MinimizedTabs() {
  const panels = useUiStore((s) => s.panels)
  const restorePanel = useUiStore((s) => s.restorePanel)

  const minimized = (Object.entries(panels) as [PanelId, { mode: PanelMode }][])
    .filter(([, p]) => p.mode === 'minimized')

  if (minimized.length === 0) return null

  const labels: Record<PanelId, string> = {
    main: 'Main View',
    inspector: 'Inspector',
    terminal: 'Terminal',
    flow: 'Flow',
  }

  return (
    <div className="flex shrink-0 items-center gap-1 border-t border-border bg-bg-surface px-3 py-1">
      {minimized.map(([id]) => (
        <button
          key={id}
          type="button"
          onClick={() => restorePanel(id)}
          className="rounded-md px-2 py-0.5 text-[11px] text-text-2 hover:bg-bg-hover hover:text-text-0"
        >
          {labels[id]}
        </button>
      ))}
    </div>
  )
}

export function MainPanels() {
  const panels = useUiStore((s) => s.panels)

  const mainMode = panels.main.mode
  const inspectorMode = panels.inspector.mode
  const terminalMode = panels.terminal.mode

  // If any panel is maximized, only render that panel
  const maximizedId = (Object.entries(panels) as [PanelId, { mode: PanelMode }][])
    .find(([, p]) => p.mode === 'maximized')?.[0]

  const panelTitles: Record<PanelId, string> = {
    main: 'Main View',
    inspector: 'Inspector',
    terminal: 'Terminal',
    flow: 'Flow',
  }

  if (maximizedId) {
    return (
      <div className="flex h-full flex-col">
        <header className="flex h-11 shrink-0 items-center gap-3 px-4 bg-bg-surface">
          <UrlPill />
          <div className="ml-auto"><ServerStatus /></div>
        </header>
        <div className="min-h-0 flex-1">
          <PanelWrapper id={maximizedId} title={panelTitles[maximizedId]}>
            {maximizedId === 'main' && <MainViewContent />}
            {maximizedId === 'inspector' && <InspectorPanel />}
            {maximizedId === 'terminal' && <TerminalPanel />}
          </PanelWrapper>
        </div>
        <MinimizedTabs />
      </div>
    )
  }

  const showMain = mainMode === 'normal'
  const showInspector = inspectorMode === 'normal'
  const showTerminal = terminalMode === 'normal'
  const showTopRow = showMain || showInspector

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-11 shrink-0 items-center gap-3 px-4 bg-bg-surface">
        <UrlPill />
        <div className="ml-auto"><ServerStatus /></div>
      </header>

      <div className="min-h-0 flex-1">
        {showTopRow && showTerminal ? (
          <ResizablePanelGroup orientation="vertical">
            <ResizablePanel defaultSize={65} minSize={20}>
              <TopRow showMain={showMain} showInspector={showInspector} />
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize={35} minSize={10}>
              <PanelWrapper id="terminal" title="Terminal">
                <TerminalPanel />
              </PanelWrapper>
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : showTopRow ? (
          <TopRow showMain={showMain} showInspector={showInspector} />
        ) : showTerminal ? (
          <PanelWrapper id="terminal" title="Terminal">
            <TerminalPanel />
          </PanelWrapper>
        ) : null}
      </div>

      <MinimizedTabs />
    </div>
  )
}

function TopRow({ showMain, showInspector }: { showMain: boolean; showInspector: boolean }) {
  if (showMain && showInspector) {
    return (
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel defaultSize={55} minSize={30}>
          <PanelWrapper id="main" title="Main View">
            <MainViewContent />
          </PanelWrapper>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={45} minSize={25}>
          <PanelWrapper id="inspector" title="Inspector">
            <InspectorPanel />
          </PanelWrapper>
        </ResizablePanel>
      </ResizablePanelGroup>
    )
  }

  if (showMain) {
    return (
      <PanelWrapper id="main" title="Main View">
        <MainViewContent />
      </PanelWrapper>
    )
  }

  return (
    <PanelWrapper id="inspector" title="Inspector">
      <InspectorPanel />
    </PanelWrapper>
  )
}
