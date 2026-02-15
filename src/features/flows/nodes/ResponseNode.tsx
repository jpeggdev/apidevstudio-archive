import { Handle, Position } from '@xyflow/react';
import { NodeChrome } from '../NodeChrome';

export function ResponseNode({ data, selected }: any) {
  return (
    <NodeChrome nodeType="response" method={data.method || 'GET'} path={data.path || '/api'} selected={selected}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--green)' }}>
          {data.statusCode || 200}
        </span>
        <span style={{ fontSize: 10, color: 'var(--text-2)' }}>
          {data.contentType || 'application/json'}
        </span>
      </div>
      {data.delay > 0 && (
        <div style={{ fontSize: 10, color: 'var(--text-2)', marginTop: 4 }}>
          Delay: {data.delay}ms
        </div>
      )}
      <Handle type="target" position={Position.Top} style={{
        width: 8, height: 8, background: 'var(--accent)',
        border: '2px solid var(--bg-surface)', borderRadius: '50%',
      }} />
      <Handle type="source" position={Position.Bottom} style={{
        width: 8, height: 8, background: 'var(--accent)',
        border: '2px solid var(--bg-surface)', borderRadius: '50%',
      }} />
    </NodeChrome>
  );
}
