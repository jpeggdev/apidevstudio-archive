import React from 'react';
import type { ResponseType } from '@/shared/types';

interface StrategyPickerProps {
  value: ResponseType;
  onChange: (value: ResponseType) => void;
}

const strategies: { value: ResponseType; label: string; description: string }[] = [
  { value: 'static', label: 'Static', description: 'Always return the same response' },
  { value: 'sequential', label: 'Sequential', description: 'Cycle through variations in order' },
  { value: 'random', label: 'Random', description: 'Pick a variation by weight' },
  { value: 'conditional', label: 'Conditional', description: 'Match variations by condition' },
];

export function StrategyPicker({ value, onChange }: StrategyPickerProps) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {strategies.map((s) => {
        const selected = value === s.value;
        return (
          <button
            key={s.value}
            onClick={() => onChange(s.value)}
            style={{
              flex: '1 1 auto',
              minWidth: 110,
              padding: '8px 10px',
              border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
              borderRadius: 6,
              background: selected ? 'var(--accent-soft, rgba(99,102,241,0.1))' : 'var(--bg-inset)',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: selected ? 'var(--accent)' : 'var(--text-0)' }}>
              {s.label}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-2)', marginTop: 2 }}>
              {s.description}
            </div>
          </button>
        );
      })}
    </div>
  );
}
