import { Handle, Position } from '@xyflow/react';
import { NodeChrome } from '../NodeChrome';

export function BranchNode({ data, selected }: any) {
  const variations: string[] = data.variations || ['default'];

  return (
    <NodeChrome nodeType="branch" method={data.method || 'GET'} path={data.path || '/api'} selected={selected}>
      <div style={{ fontSize: 10, color: 'var(--text-2)' }}>
        Strategy: {data.strategy || 'round-robin'}
      </div>
      <div style={{ fontSize: 10, color: 'var(--text-2)', marginTop: 4 }}>
        {variations.length} variation{variations.length !== 1 ? 's' : ''}
      </div>
      <Handle type="target" position={Position.Top} style={{
        width: 8, height: 8, background: 'var(--yellow)',
        border: '2px solid var(--bg-surface)', borderRadius: '50%',
      }} />
      {variations.map((_, i) => (
        <Handle
          key={`output-${i}`}
          id={`output-${i}`}
          type="source"
          position={Position.Bottom}
          style={{
            width: 8, height: 8, background: 'var(--yellow)',
            border: '2px solid var(--bg-surface)', borderRadius: '50%',
            left: `${((i + 1) / (variations.length + 1)) * 100}%`,
          }}
        />
      ))}
    </NodeChrome>
  );
}
