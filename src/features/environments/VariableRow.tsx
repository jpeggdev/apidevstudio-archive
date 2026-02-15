import React, { useState } from 'react';
import type { EnvironmentVariable } from '@/shared/types';

interface VariableRowProps {
  variable: EnvironmentVariable;
  onChange: (updated: EnvironmentVariable) => void;
  onDelete: () => void;
}

export function VariableRow({ variable, onChange, onDelete }: VariableRowProps) {
  const [revealed, setRevealed] = useState(false);

  const displayValue = variable.is_secret && !revealed ? '••••••' : variable.value;

  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center', marginBottom: 4 }}>
      <input
        type="text"
        value={variable.key}
        onChange={(e) => onChange({ ...variable, key: e.target.value })}
        placeholder="KEY"
        style={{ ...inputStyle, flex: '0 0 40%' }}
      />
      <input
        type="text"
        value={variable.is_secret && !revealed ? '' : variable.value}
        onChange={(e) => onChange({ ...variable, value: e.target.value })}
        placeholder={variable.is_secret && !revealed ? displayValue : 'value'}
        style={{ ...inputStyle, flex: '0 0 40%' }}
        onFocus={() => { if (variable.is_secret) setRevealed(true); }}
      />
      <button
        onClick={() => {
          if (variable.is_secret) {
            setRevealed(!revealed);
          } else {
            onChange({ ...variable, is_secret: true });
          }
        }}
        title={variable.is_secret ? (revealed ? 'Hide value' : 'Reveal value') : 'Mark as secret'}
        style={{
          ...iconBtnStyle,
          color: variable.is_secret ? 'var(--accent)' : 'var(--text-3)',
        }}
      >
        {variable.is_secret && !revealed ? '◉' : '○'}
      </button>
      <button
        onClick={() => onChange({ ...variable, enabled: !variable.enabled })}
        title={variable.enabled ? 'Disable variable' : 'Enable variable'}
        style={{
          ...iconBtnStyle,
          color: variable.enabled ? 'var(--green)' : 'var(--text-3)',
        }}
      >
        {variable.enabled ? '✓' : '–'}
      </button>
      <button onClick={onDelete} title="Remove variable" style={{ ...iconBtnStyle, color: 'var(--text-2)' }}>
        ✕
      </button>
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
  minWidth: 0,
};

const iconBtnStyle: React.CSSProperties = {
  width: 22,
  height: 22,
  padding: 0,
  border: 'none',
  background: 'none',
  cursor: 'pointer',
  fontSize: 12,
  lineHeight: '22px',
  textAlign: 'center',
  borderRadius: 3,
  flexShrink: 0,
};
