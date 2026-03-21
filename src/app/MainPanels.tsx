import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/shared/components/ui/resizable"
import { useUiStore, type PanelId, type PanelMode } from '@/shared/stores'
import { PanelWrapper } from '@/shared/components/PanelWrapper'
import { EndpointSidebar } from '@/features/endpoints/EndpointSidebar'
import { RequestFeed } from '@/features/feed/RequestFeed'
import { EnvironmentListView } from '@/features/environments/EnvironmentListView'
import { RecordingListView } from '@/features/recordings/RecordingListView'
import { InspectorPanel } from '@/features/inspector/InspectorPanel'
import { TerminalPanel } from '@/features/terminal/TerminalPanel'
import { ImportExportPanel } from '@/features/import-export/ImportExportPanel'
import { TunnelMainView } from '@/features/tunnel/tunnel-main-view'
import { McpMainView } from '@/features/mcp/mcp-main-view'
import { FlowListView } from '@/features/flows/FlowListView'
import { FlowEditor } from '@/features/flows/FlowEditor'
import { SettingsPanel } from '@/features/settings/SettingsPanel'
import { UrlPill } from "@/shared/components/ui/url-pill"
import { ServerStatus } from '@/shared/components/ui/server-status'

const sectionTitles: Record<string, string> = {
  endpoints: 'Endpoints',
  feed: 'Request Feed',
  recordings: 'Recordings',
  flows: 'Flows',
  environments: 'Environments',
  'import-export': 'Import / Export',
  'mcp-server': 'MCP Server',
  tunnel: 'Tunnel',
  settings: 'Settings',
}

const panelTitles: Record<PanelId, string> = {
  main: 'Main View',
  inspector: 'Inspector',
  terminal: 'Terminal',
  flow: 'Flow',
}

function MainViewContent() {
  const activeSection = useUiStore((s) => s.activeSection)

  if (activeSection === 'endpoints') {
    return <EndpointSidebar />
  }
  if (activeSection === 'feed') {
    return <RequestFeed />
  }
  if (activeSection === 'environments') {
    return <EnvironmentListView />
  }
  if (activeSection === 'recordings') {
    return <RecordingListView />
  }
  if (activeSection === 'flows') {
    return <FlowListView />
  }
  if (activeSection === 'import-export') {
    return <ImportExportPanel />
  }
  if (activeSection === 'tunnel') {
    return <TunnelMainView />
  }
  if (activeSection === 'mcp-server') {
    return <McpMainView />
  }
  if (activeSection === 'settings') {
    return <SettingsPanel />
  }
  return (
    <div className="flex h-full items-center justify-center text-sm text-text-2">
      {activeSection.charAt(0).toUpperCase() + activeSection.slice(1)}
    </div>
  )
}

function MinimizedTabs() {
  const panels = useUiStore((s) => s.panels)
  const restorePanel = useUiStore((s) => s.restorePanel)
  const activeSection = useUiStore((s) => s.activeSection)

  const minimized = (Object.entries(panels) as [PanelId, { mode: PanelMode }][])
    .filter(([, p]) => p.mode === 'minimized')

  if (minimized.length === 0) return null

  return (
    <div className="flex shrink-0 items-center gap-1 border-t border-border bg-bg-surface px-3 py-1">
      {minimized.map(([id]) => (
        <button
          key={id}
          type="button"
          onClick={() => restorePanel(id)}
          className="rounded-md px-2 py-0.5 text-[13px] text-text-2 hover:bg-bg-hover hover:text-text-0"
        >
          {id === 'main' ? (sectionTitles[activeSection] ?? panelTitles[id]) : panelTitles[id]}
        </button>
      ))}
    </div>
  )
}

export function MainPanels() {
  const panels = useUiStore((s) => s.panels)
  const activeSection = useUiStore((s) => s.activeSection)

  const mainMode = panels.main.mode
  const inspectorMode = panels.inspector.mode
  const terminalMode = panels.terminal.mode

  const showMain = mainMode === 'normal'
  const showInspector = inspectorMode === 'normal' && activeSection !== 'settings'
  const showTerminal = terminalMode === 'normal'
  const showTopRow = showMain || showInspector

  const flowMode = panels.flow.mode
  const showFlow = flowMode === 'normal' && activeSection === 'flows'

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-border px-4 bg-bg-surface">
        <UrlPill />
        <div className="ml-auto"><ServerStatus /></div>
      </header>

      <div className="relative min-h-0 flex-1">
        {showTopRow && showFlow && showTerminal ? (
          // Flows: 3-panel vertical layout
          <ResizablePanelGroup orientation="vertical">
            <ResizablePanel defaultSize={20} minSize={10}>
              <TopRow showMain={showMain} showInspector={showInspector} />
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize={50} minSize={15}>
              <PanelWrapper id="flow" title="Flow Editor">
                <FlowEditor />
              </PanelWrapper>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize={30} minSize={10}>
              <PanelWrapper id="terminal" title="Terminal">
                <TerminalPanel />
              </PanelWrapper>
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : showTopRow && showFlow ? (
          // Flows without terminal
          <ResizablePanelGroup orientation="vertical">
            <ResizablePanel defaultSize={30} minSize={10}>
              <TopRow showMain={showMain} showInspector={showInspector} />
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize={70} minSize={15}>
              <PanelWrapper id="flow" title="Flow Editor">
                <FlowEditor />
              </PanelWrapper>
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : showFlow && showTerminal ? (
          // Flow editor + terminal only (top row minimized)
          <ResizablePanelGroup orientation="vertical">
            <ResizablePanel defaultSize={65} minSize={15}>
              <PanelWrapper id="flow" title="Flow Editor">
                <FlowEditor />
              </PanelWrapper>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize={35} minSize={10}>
              <PanelWrapper id="terminal" title="Terminal">
                <TerminalPanel />
              </PanelWrapper>
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : showFlow ? (
          // Flow editor only
          <PanelWrapper id="flow" title="Flow Editor">
            <FlowEditor />
          </PanelWrapper>
        ) : showTopRow && showTerminal ? (
          // Original: top row + terminal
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
  const activeSection = useUiStore((s) => s.activeSection)
  const mainTitle = sectionTitles[activeSection] ?? 'Main View'

  if (showMain && showInspector) {
    return (
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel defaultSize={55} minSize={30}>
          <PanelWrapper id="main" title={mainTitle}>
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
      <PanelWrapper id="main" title={mainTitle}>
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
