import React from 'react';
import type { ResponseVariation, ResponseType } from '@/shared/types';
import { HeaderEditor } from '../shared/HeaderEditor';

interface VariationEditorProps {
  variation: ResponseVariation;
  strategy: ResponseType;
  onChange: (updated: ResponseVariation) => void;
  onClose: () => void;
}

export function VariationEditor({ variation, strategy, onChange, onClose }: VariationEditorProps) {
  const update = <K extends keyof ResponseVariation>(key: K, val: ResponseVariation[K]) => {
    onChange({ ...variation, [key]: val });
  };

  return (
    <div
      style={{
        padding: 12,
        background: 'var(--bg-raised)',
        border: '1px solid var(--border)',
        borderRadius: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-0)' }}>Edit Variation</span>
        <button onClick={onClose} style={closeBtnStyle}>Done</button>
      </div>

      <Field label="Name">
        <input
          type="text"
          value={variation.id}
          readOnly
          style={{ ...inputStyle, opacity: 0.6 }}
        />
      </Field>

      {strategy === 'conditional' && (
        <Field label="Condition">
          <input
            type="text"
            value={variation.condition ?? ''}
            onChange={(e) => update('condition', e.target.value || null)}
            placeholder="e.g. req.query.type === 'admin'"
            style={{ ...inputStyle, fontFamily: 'var(--font-mono, monospace)' }}
          />
        </Field>
      )}

      {strategy === 'random' && (
        <Field label="Weight">
          <input
            type="number"
            min={0}
            value={variation.weight ?? 1}
            onChange={(e) => update('weight', Number(e.target.value) || null)}
            style={inputStyle}
          />
        </Field>
      )}

      <Field label="Status Code">
        <input
          type="number"
          min={100}
          max={599}
          value={variation.status_code}
          onChange={(e) => update('status_code', Number(e.target.value))}
          style={{ ...inputStyle, width: 80 }}
        />
      </Field>

      <Field label="Delay (ms)">
        <input
          type="number"
          min={0}
          value={variation.delay ?? 0}
          onChange={(e) => update('delay', Number(e.target.value) || null)}
          style={{ ...inputStyle, width: 100 }}
        />
      </Field>

      <Field label="Headers">
        <HeaderEditor headers={variation.headers} onChange={(h) => update('headers', h)} />
      </Field>

      <Field label="Body">
        <textarea
          value={variation.body}
          onChange={(e) => update('body', e.target.value)}
          spellCheck={false}
          style={{
            width: '100%',
            minHeight: 100,
            padding: '6px 8px',
            fontSize: 12,
            fontFamily: 'var(--font-mono, monospace)',
            background: 'var(--bg-inset)',
            border: '1px solid var(--border)',
            borderRadius: 4,
            color: 'var(--text-0)',
            outline: 'none',
            resize: 'vertical',
            boxSizing: 'border-box',
          }}
        />
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={labelStyle}>{label}</div>
      {children}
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
};

const closeBtnStyle: React.CSSProperties = {
  padding: '4px 10px',
  fontSize: 11,
  background: 'var(--accent)',
  border: 'none',
  borderRadius: 4,
  color: '#fff',
  cursor: 'pointer',
};
