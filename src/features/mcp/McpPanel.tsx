import React, { useEffect, useCallback, useState } from 'react';
import { useMcpStore } from '@/shared/stores';
import { PulseDot } from '@/shared/components/PulseDot';
import { McpLogViewer } from './McpLogViewer';

export function McpPanel() {
  const { isRunning, port, loading, start, stop, checkStatus } = useMcpStore();
  const [portInput, setPortInput] = useState(String(port));

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    setPortInput(String(port));
  }, [port]);

  const handleToggle = useCallback(async () => {
    if (isRunning) {
      await stop();
    } else {
      await start({ port: Number(portInput) || 3100, logging_mode: 'rolling' });
    }
  }, [isRunning, stop, start, portInput]);

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-0)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        MCP Server
      </div>

      {/* Status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-1)' }}>
        {isRunning ? (
          <PulseDot color="var(--green)" />
        ) : (
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--text-2)', display: 'inline-block' }} />
        )}
        <span>{isRunning ? 'Running' : 'Stopped'}</span>
      </div>

      {/* Port */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Port</span>
        <input
          type="text"
          value={portInput}
          onChange={(e) => setPortInput(e.target.value)}
          disabled={isRunning}
          style={inputStyle}
        />
      </div>

      {/* Start/Stop */}
      <button
        onClick={handleToggle}
        disabled={loading}
        style={{
          padding: '5px 10px',
          fontSize: 11,
          fontWeight: 600,
          background: isRunning ? 'var(--red-soft)' : 'var(--green-soft)',
          color: isRunning ? 'var(--red)' : 'var(--green)',
          border: 'none',
          borderRadius: 3,
          cursor: loading ? 'wait' : 'pointer',
          opacity: loading ? 0.6 : 1,
        }}
      >
        {loading ? 'Loading...' : isRunning ? 'Stop Server' : 'Start Server'}
      </button>

      {/* Connection info */}
      {isRunning && (
        <div style={{ padding: 8, background: 'var(--bg-inset)', borderRadius: 4, fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
          stdio://localhost:{port}
        </div>
      )}

      {/* Log viewer */}
      <McpLogViewer />
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  padding: '4px 6px',
  fontSize: 11,
  fontFamily: 'var(--font-mono)',
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
  width: 80,
};
