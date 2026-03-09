import { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Play } from 'lucide-react'
import type { XyNodeData } from '../converters'

export const ActionNode = memo(function ActionNode({ data }: NodeProps) {
  const nodeData = data as unknown as XyNodeData
  const config = nodeData.config
  const targetUrl = config.type === 'action' ? config.target_url : null

  return (
    <div className="rounded-lg border-2 border-teal bg-bg-surface px-3 py-2 shadow-sm min-w-[160px]">
      <Handle type="target" position={Position.Top} id="in" className="!bg-teal !w-2.5 !h-2.5" />
      <div className="flex items-center gap-2 text-teal">
        <Play size={14} />
        <span className="text-[13px] font-semibold uppercase">Action</span>
      </div>
      <div className="mt-1 text-[12px] font-mono text-text-2 truncate max-w-[200px]">
        {targetUrl ?? 'No target'}
      </div>
      <Handle type="source" position={Position.Bottom} id="success" className="!bg-green !w-2.5 !h-2.5" style={{ left: '33%' }} />
      <Handle type="source" position={Position.Bottom} id="failure" className="!bg-red !w-2.5 !h-2.5" style={{ left: '67%' }} />
    </div>
  )
})
