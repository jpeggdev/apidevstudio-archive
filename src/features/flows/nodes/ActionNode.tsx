import { Handle, Position } from '@xyflow/react';
import { NodeChrome } from '../NodeChrome';

export function ActionNode({ data, selected }: any) {
  return (
    <NodeChrome nodeType="action" method={data.targetMethod || 'POST'} path={data.path || '/api'} selected={selected}>
      {data.targetUrl && (
        <div style={{ fontSize: 10, color: 'var(--text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {data.targetUrl}
        </div>
      )}
      {data.expectedStatus && (
        <div style={{ fontSize: 10, color: 'var(--text-2)', marginTop: 4 }}>
          Expect: {data.expectedStatus}
        </div>
      )}
      <Handle type="target" position={Position.Top} style={{
        width: 8, height: 8, background: 'var(--teal)',
        border: '2px solid var(--bg-surface)', borderRadius: '50%',
      }} />
      <Handle
        id="success"
        type="source"
        position={Position.Bottom}
        style={{
          width: 8, height: 8, background: 'var(--green)',
          border: '2px solid var(--bg-surface)', borderRadius: '50%',
          left: '33%',
        }}
      />
      <Handle
        id="failure"
        type="source"
        position={Position.Bottom}
        style={{
          width: 8, height: 8, background: 'var(--red)',
          border: '2px solid var(--bg-surface)', borderRadius: '50%',
          left: '66%',
        }}
      />
    </NodeChrome>
  );
}
