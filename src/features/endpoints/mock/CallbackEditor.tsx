import React from 'react';
import type { Callback } from '@/shared/types';
import { HeaderEditor } from '../shared/HeaderEditor';

interface CallbackEditorProps {
  callbacks: Callback[];
  onChange: (callbacks: Callback[]) => void;
}

export function CallbackEditor({ callbacks, onChange }: CallbackEditorProps) {
  const addCallback = () => {
    const cb: Callback = {
      delay_ms: 0,
      url: '',
      method: 'POST',
      headers: {},
      body: '',
    };
    onChange([...callbacks, cb]);
  };

  const removeCallback = (index: number) => {
    onChange(callbacks.filter((_, i) => i !== index));
  };

  const updateCallback = (index: number, updated: Callback) => {
    onChange(callbacks.map((cb, i) => (i === index ? updated : cb)));
  };

  return (
    <div>
      {callbacks.map((cb, i) => (
        <CallbackRow
          key={i}
          callback={cb}
          onChange={(updated) => updateCallback(i, updated)}
          onRemove={() => removeCallback(i)}
        />
      ))}
      <button onClick={addCallback} style={addBtnStyle}>
        + Add Callback
      </button>
    </div>
  );
}

function CallbackRow({
  callback,
  onChange,
  onRemove,
}: {
  callback: Callback;
  onChange: (cb: Callback) => void;
  onRemove: () => void;
}) {
  const update = <K extends keyof Callback>(key: K, val: Callback[K]) => {
    onChange({ ...callback, [key]: val });
  };

  return (
    <div
      style={{
        padding: 10,
        marginBottom: 6,
        background: 'var(--bg-inset)',
        border: '1px solid var(--border)',
        borderRadius: 4,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <select
          value={callback.method}
          onChange={(e) => update('method', e.target.value)}
          style={selectStyle}
        >
          {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <input
          type="text"
          value={callback.url}
          onChange={(e) => update('url', e.target.value)}
          placeholder="https://example.com/callback"
          style={{ ...inputStyle, flex: 1 }}
        />
        <input
          type="number"
          min={0}
          value={callback.delay_ms}
          onChange={(e) => update('delay_ms', Number(e.target.value))}
          style={{ ...inputStyle, width: 70 }}
          title="Delay (ms)"
        />
        <span style={{ fontSize: 10, color: 'var(--text-2)' }}>ms</span>
        <button onClick={onRemove} style={removeBtnStyle} title="Remove callback">x</button>
      </div>

      <div>
        <div style={labelStyle}>Headers</div>
        <HeaderEditor headers={callback.headers} onChange={(h) => update('headers', h)} />
      </div>

      <div>
        <div style={labelStyle}>Body</div>
        <textarea
          value={callback.body}
          onChange={(e) => update('body', e.target.value)}
          spellCheck={false}
          style={{
            width: '100%',
            minHeight: 60,
            padding: '4px 6px',
            fontSize: 12,
            fontFamily: 'var(--font-mono, monospace)',
            background: 'var(--bg-raised)',
            border: '1px solid var(--border)',
            borderRadius: 3,
            color: 'var(--text-0)',
            outline: 'none',
            resize: 'vertical',
            boxSizing: 'border-box',
          }}
        />
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  color: 'var(--text-1)',
  textTransform: 'uppercase',
  marginBottom: 4,
};

const inputStyle: React.CSSProperties = {
  padding: '4px 6px',
  fontSize: 12,
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
  minWidth: 0,
};

const selectStyle: React.CSSProperties = {
  padding: '4px 6px',
  fontSize: 12,
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
};

const removeBtnStyle: React.CSSProperties = {
  width: 20,
  height: 20,
  padding: 0,
  border: 'none',
  background: 'none',
  color: 'var(--text-2)',
  cursor: 'pointer',
  fontSize: 12,
  lineHeight: '20px',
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
};
