import { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Zap } from 'lucide-react'
import type { XyNodeData } from '../converters'

export const TriggerNode = memo(function TriggerNode({ data }: NodeProps) {
  const nodeData = data as unknown as XyNodeData
  const config = nodeData.config
  const method = config.type === 'trigger' ? config.method : ''
  const path = config.type === 'trigger' ? config.path : ''

  return (
    <div className="rounded-lg border-2 border-green bg-bg-surface px-3 py-2 shadow-sm min-w-[160px]">
      <div className="flex items-center gap-2 text-green">
        <Zap size={14} />
        <span className="text-[11px] font-semibold uppercase">Trigger</span>
      </div>
      <div className="mt-1 text-[11px] font-mono text-text-1">
        {method} {path}
      </div>
      <Handle type="source" position={Position.Bottom} id="out" className="!bg-green !w-2.5 !h-2.5" />
    </div>
  )
})
