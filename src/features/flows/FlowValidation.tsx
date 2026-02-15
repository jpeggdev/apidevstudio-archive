import React, { useState } from 'react';

interface FlowValidationProps {
  issues: Array<{ rule: string; severity: 'error' | 'warning'; message: string; nodeId?: string }>;
  isValid: boolean;
  errorCount: number;
  warningCount: number;
}

export function FlowValidation({ issues, isValid, errorCount, warningCount }: FlowValidationProps) {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ position: 'relative' }}>
      {/* Indicator button */}
      <button
        onClick={() => setOpen(!open)}
        style={{
          display: 'flex', alignItems: 'center', gap: 4,
          background: 'none', border: 'none', cursor: 'pointer',
          fontSize: 11, color: isValid ? 'var(--green)' : 'var(--yellow)',
        }}
      >
        {isValid ? '\u2713' : '\u26A0'}
        {!isValid && (
          <span>{errorCount + warningCount}</span>
        )}
      </button>

      {/* Dropdown */}
      {open && issues.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', right: 0, marginTop: 4,
          background: 'var(--bg-raised)', border: '1px solid var(--border)',
          borderRadius: 6, padding: 8, minWidth: 240, zIndex: 100,
          boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
        }}>
          {issues.map((issue, i) => (
            <div key={i} style={{
              display: 'flex', gap: 6, alignItems: 'start',
              padding: '4px 0', fontSize: 11,
              color: issue.severity === 'error' ? 'var(--red)' : 'var(--yellow)',
            }}>
              <span>{issue.severity === 'error' ? '\u2715' : '\u26A0'}</span>
              <span style={{ color: 'var(--text-1)' }}>{issue.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
