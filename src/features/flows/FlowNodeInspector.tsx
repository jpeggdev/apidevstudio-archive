import { useFlowStore } from '@/shared/stores/flowStore'
import { DetailEmptyState } from '@/shared/components/DetailPanel'
import type { FlowNodeConfig } from '@/shared/types'
import { Zap, Send, GitBranch, Play } from 'lucide-react'

export function FlowNodeInspector() {
  const flows = useFlowStore((s) => s.flows)
  const activeFlowId = useFlowStore((s) => s.activeFlowId)
  const selectedNodeId = useFlowStore((s) => s.selectedNodeId)
  const activeFlow = flows.find((f) => f.id === activeFlowId)

  if (!activeFlow) {
    return <DetailEmptyState message="Select a flow to view details" />
  }

  const selectedNode = selectedNodeId
    ? activeFlow.nodes.find((n) => n.id === selectedNodeId)
    : null

  if (!selectedNode) {
    return <FlowInfo name={activeFlow.name} description={activeFlow.description} enabled={activeFlow.enabled} />
  }

  return <NodeConfig config={selectedNode.config} />
}

function FlowInfo({ name, description, enabled }: { name: string; description: string; enabled: boolean }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div>
        <div className="text-[13px] font-semibold text-text-0">{name}</div>
        {description && <div className="mt-1 text-[12px] text-text-2">{description}</div>}
      </div>
      <div className="flex items-center gap-2 text-[12px] text-text-2">
        <span className={enabled ? 'text-green-500' : 'text-text-3'}>
          {enabled ? 'Enabled' : 'Disabled'}
        </span>
      </div>
    </div>
  )
}

function NodeConfig({ config }: { config: FlowNodeConfig }) {
  switch (config.type) {
    case 'trigger':
      return (
        <ConfigSection icon={<Zap size={14} />} title="Trigger">
          <ConfigRow label="Method" value={config.method} />
          <ConfigRow label="Path" value={config.path} />
        </ConfigSection>
      )
    case 'response':
      return (
        <ConfigSection icon={<Send size={14} />} title="Response">
          <ConfigRow label="Status" value={String(config.status_code)} />
          {config.headers && <ConfigRow label="Headers" value={JSON.stringify(config.headers)} />}
          {config.body && <ConfigRow label="Body" value={config.body} />}
          {config.delay_ms != null && <ConfigRow label="Delay" value={`${config.delay_ms}ms`} />}
        </ConfigSection>
      )
    case 'branch':
      return (
        <ConfigSection icon={<GitBranch size={14} />} title="Branch">
          {config.variations.length === 0 && (
            <div className="text-[12px] text-text-3">No variations</div>
          )}
          {config.variations.map((v) => (
            <ConfigRow key={v.id} label={v.label} value={`${v.weight}%`} />
          ))}
        </ConfigSection>
      )
    case 'action':
      return (
        <ConfigSection icon={<Play size={14} />} title="Action">
          <ConfigRow label="Target" value={config.target_url ?? '—'} />
          {config.delay_ms != null && <ConfigRow label="Delay" value={`${config.delay_ms}ms`} />}
        </ConfigSection>
      )
  }
}

function ConfigSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2">
        <span className="text-text-2">{icon}</span>
        <span className="text-[13px] font-semibold text-text-0">{title}</span>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  )
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[12px]">
      <span className="text-text-2">{label}</span>
      <span className="font-mono text-text-0">{value}</span>
    </div>
  )
}
