import React from 'react';

interface HeaderEditorProps {
  headers: Record<string, string>;
  onChange: (headers: Record<string, string>) => void;
}

export function HeaderEditor({ headers, onChange }: HeaderEditorProps) {
  const entries = Object.entries(headers);

  const updateKey = (oldKey: string, newKey: string) => {
    const next: Record<string, string> = {};
    for (const [k, v] of entries) {
      next[k === oldKey ? newKey : k] = v;
    }
    onChange(next);
  };

  const updateValue = (key: string, newValue: string) => {
    onChange({ ...headers, [key]: newValue });
  };

  const removeRow = (key: string) => {
    const next = { ...headers };
    delete next[key];
    onChange(next);
  };

  const addRow = () => {
    let name = 'X-Header';
    let i = 1;
    while (headers[name] !== undefined) {
      name = `X-Header-${i++}`;
    }
    onChange({ ...headers, [name]: '' });
  };

  return (
    <div>
      {entries.length > 0 && (
        <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
          <span style={{ flex: 1, fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Key</span>
          <span style={{ flex: 1, fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Value</span>
          <span style={{ width: 24 }} />
        </div>
      )}
      {entries.map(([key, value]) => (
        <div key={key} style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
          <input
            type="text"
            value={key}
            onChange={(e) => updateKey(key, e.target.value)}
            style={inputStyle}
          />
          <input
            type="text"
            value={value}
            onChange={(e) => updateValue(key, e.target.value)}
            style={inputStyle}
          />
          <button onClick={() => removeRow(key)} style={removeBtnStyle} title="Remove header">
            x
          </button>
        </div>
      ))}
      <button onClick={addRow} style={addBtnStyle}>
        + Add Header
      </button>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  flex: 1,
  padding: '4px 6px',
  fontSize: 12,
  fontFamily: 'var(--font-mono, monospace)',
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
  minWidth: 0,
};

const removeBtnStyle: React.CSSProperties = {
  width: 24,
  height: 24,
  padding: 0,
  border: 'none',
  background: 'none',
  color: 'var(--text-2)',
  cursor: 'pointer',
  fontSize: 13,
  lineHeight: '24px',
  textAlign: 'center',
  borderRadius: 3,
  flexShrink: 0,
};

const addBtnStyle: React.CSSProperties = {
  padding: '4px 8px',
  fontSize: 11,
  background: 'none',
  border: '1px dashed var(--border)',
  borderRadius: 4,
  color: 'var(--text-1)',
  cursor: 'pointer',
  marginTop: 4,
};
