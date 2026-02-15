import React from 'react';

interface PlayModeProps {
  isRunning: boolean;
  completionSummary: { passed: number; failed: number; total: number } | null;
  onStop: () => void;
}

export function PlayMode({ isRunning, completionSummary, onStop }: PlayModeProps) {
  if (!isRunning && !completionSummary) return null;

  return (
    <div style={{
      position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)',
      background: 'rgba(22, 24, 34, 0.9)', backdropFilter: 'blur(8px)',
      border: '1px solid var(--border)', borderRadius: 8,
      padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 12,
      fontSize: 11, color: 'var(--text-0)', zIndex: 10,
    }}>
      {isRunning ? (
        <>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)', animation: 'pulse 1.5s infinite' }} />
          <span>Running flow...</span>
          <button onClick={onStop} style={{
            background: 'var(--red-soft)', color: 'var(--red)',
            border: 'none', borderRadius: 3, padding: '2px 8px',
            fontSize: 10, fontWeight: 600, cursor: 'pointer',
          }}>
            Stop
          </button>
        </>
      ) : completionSummary ? (
        <>
          <span style={{ color: 'var(--green)' }}>{'\u2713'} {completionSummary.passed}</span>
          {completionSummary.failed > 0 && (
            <span style={{ color: 'var(--red)' }}>{'\u2715'} {completionSummary.failed}</span>
          )}
          <span style={{ color: 'var(--text-2)' }}>/ {completionSummary.total}</span>
        </>
      ) : null}
    </div>
  );
}
