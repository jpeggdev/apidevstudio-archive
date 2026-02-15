import React from 'react';

export function PillSelector<T extends string>({ value, options, onChange }: {
  value: T;
  options: { label: string; value: T }[];
  onChange: (val: T) => void;
}) {
  return (
    <div style={{ display: 'flex', gap: 0, borderRadius: 6, overflow: 'hidden', border: '1px solid var(--border)' }}>
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          style={{
            padding: '4px 10px', fontSize: 11, border: 'none', cursor: 'pointer',
            background: value === opt.value ? 'var(--accent)' : 'var(--bg-surface)',
            color: value === opt.value ? 'var(--text-0)' : 'var(--text-1)',
            fontWeight: value === opt.value ? 600 : 400,
            transition: 'background 0.15s',
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
