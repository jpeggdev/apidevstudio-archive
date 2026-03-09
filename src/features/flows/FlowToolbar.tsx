import { Plus, Play, Save, ZoomIn, ZoomOut, Maximize } from 'lucide-react'
import { useReactFlow } from '@xyflow/react'
import { useFlowStore } from '@/shared/stores/flowStore'
import { useProjectStore } from '@/shared/stores'

type AddNodeType = 'trigger' | 'response' | 'branch' | 'action'

interface FlowToolbarProps {
  onAddNode: (type: AddNodeType) => void
  onSave: () => void
  saving: boolean
}

export function FlowToolbar({ onAddNode, onSave, saving }: FlowToolbarProps) {
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const activeFlowId = useFlowStore((s) => s.activeFlowId)
  const flows = useFlowStore((s) => s.flows)
  const activeFlow = flows.find((f) => f.id === activeFlowId)

  return (
    <div className="flex items-center gap-2 border-b border-border px-3 py-1.5">
      <span className="text-[12px] font-medium text-text-0">
        {activeFlow?.name ?? 'Flow Editor'}
      </span>

      <div className="ml-4 flex gap-1">
        <ToolbarButton label="Add Trigger" onClick={() => onAddNode('trigger')}>
          <Plus size={12} />
          <span>Trigger</span>
        </ToolbarButton>
        <ToolbarButton label="Add Response" onClick={() => onAddNode('response')}>
          <Plus size={12} />
          <span>Response</span>
        </ToolbarButton>
        <ToolbarButton label="Add Branch" onClick={() => onAddNode('branch')}>
          <Plus size={12} />
          <span>Branch</span>
        </ToolbarButton>
        <ToolbarButton label="Add Action" onClick={() => onAddNode('action')}>
          <Plus size={12} />
          <span>Action</span>
        </ToolbarButton>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <ToolbarButton label="Zoom In" onClick={() => zoomIn()}>
          <ZoomIn size={14} />
        </ToolbarButton>
        <ToolbarButton label="Zoom Out" onClick={() => zoomOut()}>
          <ZoomOut size={14} />
        </ToolbarButton>
        <ToolbarButton label="Fit View" onClick={() => fitView({ padding: 0.2 })}>
          <Maximize size={14} />
        </ToolbarButton>

        <div className="mx-1 h-4 w-px bg-border" />

        <ToolbarButton label="Save" onClick={onSave} disabled={saving}>
          <Save size={14} />
        </ToolbarButton>
      </div>
    </div>
  )
}

function ToolbarButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] text-text-2 hover:bg-bg-hover hover:text-text-1 disabled:opacity-50"
      aria-label={label}
    >
      {children}
    </button>
  )
}
