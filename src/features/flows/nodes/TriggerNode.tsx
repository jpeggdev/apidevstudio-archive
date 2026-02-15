import { Handle, Position } from '@xyflow/react';
import { NodeChrome } from '../NodeChrome';

export function TriggerNode({ data, selected }: any) {
  return (
    <NodeChrome nodeType="trigger" method={data.method || 'GET'} path={data.path || '/api'} selected={selected}>
      <div style={{ fontSize: 10, color: 'var(--text-2)' }}>
        Trigger: {data.triggerType || 'incoming_request'}
      </div>
      {data.condition && (
        <div style={{ fontSize: 10, color: 'var(--yellow)', marginTop: 4 }}>
          Condition: {data.condition}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} style={{
        width: 8, height: 8, background: 'var(--green)',
        border: '2px solid var(--bg-surface)', borderRadius: '50%',
      }} />
    </NodeChrome>
  );
}
