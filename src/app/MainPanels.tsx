import { Group, Panel, Separator } from 'react-resizable-panels'
import { useUiStore, useEndpointStore } from '@/shared/stores'
import { EndpointConfig } from '@/features/endpoints/EndpointConfig'

function ResizeHandle({ orientation = 'horizontal' }: { orientation?: 'horizontal' | 'vertical' }) {
  const isHorizontal = orientation === 'horizontal'
  return (
    <Separator
      className={`group relative flex items-center justify-center ${
        isHorizontal ? 'w-px' : 'h-px'
      }`}
    >
      <div
        className={`bg-border group-hover:bg-accent group-data-[resize-handle-active]:bg-accent ${
          isHorizontal ? 'h-full w-px' : 'h-px w-full'
        }`}
      />
    </Separator>
  )
}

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
    <Group orientation="horizontal" className="flex-1">
      <Panel defaultSize={55} minSize={30}>
        <div className="h-full rounded-tl-lg border-l border-t border-border bg-bg-surface">
          <PanelPlaceholder name="Primary Panel" />
        </div>
      </Panel>
      <ResizeHandle orientation="horizontal" />
      <Panel defaultSize={45} minSize={25}>
        <Group orientation="vertical">
          <Panel defaultSize={60} minSize={20}>
            <div className="h-full border-t border-border bg-bg-surface">
              {showEndpointConfig ? <EndpointConfig /> : <PanelPlaceholder name="Inspector" />}
            </div>
          </Panel>
          <ResizeHandle orientation="vertical" />
          <Panel defaultSize={40} minSize={15}>
            <div className="h-full border-t border-border bg-bg-surface">
              <PanelPlaceholder name="Terminal" />
            </div>
          </Panel>
        </Group>
      </Panel>
    </Group>
  )
}
