import React from 'react';
import { BaseEdge, getBezierPath } from '@xyflow/react';

export function ConnectionLine({
  id, sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition, style, markerEnd,
}: any) {
  const [edgePath] = getBezierPath({
    sourceX, sourceY, sourcePosition,
    targetX, targetY, targetPosition,
  });

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      markerEnd={markerEnd}
      style={{
        ...style,
        stroke: 'var(--accent)',
        strokeWidth: 2,
        strokeDasharray: '6 3',
        animation: 'dash-flow 1s linear infinite',
      }}
    />
  );
}
