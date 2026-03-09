import { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Send } from 'lucide-react'
import type { XyNodeData } from '../converters'

export const ResponseNode = memo(function ResponseNode({ data }: NodeProps) {
  const nodeData = data as unknown as XyNodeData
  const config = nodeData.config
  const statusCode = config.type === 'response' ? config.status_code : 200

  return (
    <div className="rounded-lg border-2 border-accent bg-bg-surface px-3 py-2 shadow-sm min-w-[160px]">
      <Handle type="target" position={Position.Top} id="in" className="!bg-accent !w-2.5 !h-2.5" />
      <div className="flex items-center gap-2 text-accent">
        <Send size={14} />
        <span className="text-[13px] font-semibold uppercase">Response</span>
      </div>
      <div className="mt-1 text-[13px] font-mono text-text-1">
        {statusCode}
      </div>
      <Handle type="source" position={Position.Bottom} id="out" className="!bg-accent !w-2.5 !h-2.5" />
    </div>
  )
})
