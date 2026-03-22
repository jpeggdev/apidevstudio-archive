import { useUiStore } from '@/shared/stores'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import { EndpointConfig } from '@/features/endpoints/EndpointConfig'
import { RequestInspector } from './RequestInspector'
import { EnvironmentDetailView } from '@/features/environments/EnvironmentDetailView'
import { RecordingDetailView } from '@/features/recordings/RecordingDetailView'
import { McpLogInspector } from '@/features/mcp/mcp-log-inspector'
import { FlowNodeInspector } from '@/features/flows/FlowNodeInspector'
import { FlowEditor } from '@/features/flows/FlowEditor'

export function InspectorPanel() {
  const activeSection = useUiStore((s) => s.activeSection)

  if (activeSection === 'endpoints') {
    return <EndpointConfig />
  }

  if (activeSection === 'environments') {
    return <EnvironmentDetailView />
  }

  if (activeSection === 'recordings') {
    return <RecordingDetailView />
  }

  if (activeSection === 'feed') {
    return <RequestInspector />
  }

  if (activeSection === 'flows') {
    return <FlowEditor />
  }

  if (activeSection === 'mcp-server') {
    return <McpLogInspector />
  }

  if (activeSection === 'flows') {
    return <FlowNodeInspector />
  }

  return <DetailEmptyState message="Select an item to view details" />
}
