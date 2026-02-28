import { useEnvironmentStore } from '@/shared/stores/environmentStore'
import { DetailPanel, DetailEmptyState } from '@/shared/components/DetailPanel'
import { EnvironmentEditor } from './EnvironmentEditor'

export function EnvironmentDetailView() {
  const selectedId = useEnvironmentStore((s) => s.selectedEnvironmentId)
  const environment = useEnvironmentStore((s) =>
    s.environments.find((e) => e.id === s.selectedEnvironmentId)
  )

  if (!selectedId || !environment) {
    return <DetailEmptyState message="Select an environment to edit variables" />
  }

  return (
    <DetailPanel
      title={environment.name}
      subtitle={environment.project_id ? 'Project' : 'Global'}
    >
      <EnvironmentEditor environment={environment} />
    </DetailPanel>
  )
}
