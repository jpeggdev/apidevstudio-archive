import React from 'react';
import { BaseEdge, getBezierPath } from '@xyflow/react';

export function BrokenConnection({
  id, sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition,
}: any) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX, sourceY, sourcePosition,
    targetX, targetY, targetPosition,
  });

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: 'var(--red)',
          strokeWidth: 2,
          strokeDasharray: '4 4',
        }}
      />
      {/* X marker at midpoint */}
      <text
        x={labelX}
        y={labelY}
        textAnchor="middle"
        dominantBaseline="central"
        style={{ fontSize: 14, fill: 'var(--red)', fontWeight: 700 }}
      >
        ✕
      </text>
    </>
  );
}
