import React from 'react';

export function NumberInput({ value, min, max, onChange }: {
  value: number;
  min?: number;
  max?: number;
  onChange: (val: number) => void;
}) {
  return (
    <input
      type="number"
      value={value}
      min={min}
      max={max}
      onChange={(e) => {
        const n = parseInt(e.target.value, 10);
        if (!isNaN(n)) onChange(n);
      }}
      style={{
        width: 72, padding: '3px 6px', fontSize: 12,
        background: 'var(--bg-inset)', color: 'var(--text-0)',
        border: '1px solid var(--border)', borderRadius: 4,
        fontFamily: 'var(--font-mono)',
      }}
    />
  );
}
