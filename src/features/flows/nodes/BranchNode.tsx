import { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { GitBranch } from 'lucide-react'
import type { XyNodeData } from '../converters'

export const BranchNode = memo(function BranchNode({ data }: NodeProps) {
  const nodeData = data as unknown as XyNodeData
  const config = nodeData.config
  const variations = config.type === 'branch' ? config.variations : []

  return (
    <div className="rounded-lg border-2 border-yellow bg-bg-surface px-3 py-2 shadow-sm min-w-[160px]">
      <Handle type="target" position={Position.Top} id="in" className="!bg-yellow !w-2.5 !h-2.5" />
      <div className="flex items-center gap-2 text-yellow">
        <GitBranch size={14} />
        <span className="text-[11px] font-semibold uppercase">Branch</span>
      </div>
      <div className="mt-1 space-y-0.5">
        {variations.map((v, i) => (
          <div key={v.id} className="flex items-center justify-between text-[10px] text-text-2">
            <span>{v.label}</span>
            <span>{v.weight}%</span>
          </div>
        ))}
        {variations.length === 0 && (
          <div className="text-[10px] text-text-2">No variations</div>
        )}
      </div>
      {variations.map((v, i) => (
        <Handle
          key={v.id}
          type="source"
          position={Position.Bottom}
          id={`out-${i}`}
          className="!bg-yellow !w-2.5 !h-2.5"
          style={{ left: `${((i + 1) / (variations.length + 1)) * 100}%` }}
        />
      ))}
      {variations.length === 0 && (
        <Handle type="source" position={Position.Bottom} id="out-0" className="!bg-yellow !w-2.5 !h-2.5" />
      )}
    </div>
  )
})
