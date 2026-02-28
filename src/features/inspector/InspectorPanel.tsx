import { useUiStore } from '@/shared/stores'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import { EndpointConfig } from '@/features/endpoints/EndpointConfig'
import { RequestInspector } from './RequestInspector'
import { EnvironmentDetailView } from '@/features/environments/EnvironmentDetailView'
import { RecordingDetailView } from '@/features/recordings/RecordingDetailView'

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

  return <DetailEmptyState message="Select an item to view details" />
}
