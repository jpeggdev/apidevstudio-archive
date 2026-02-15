import React, { useState } from 'react';
import type { ResponseVariation, ResponseType } from '@/shared/types';
import { VariationEditor } from './VariationEditor';

interface VariationListProps {
  variations: ResponseVariation[];
  strategy: ResponseType;
  onChange: (variations: ResponseVariation[]) => void;
}

export function VariationList({ variations, strategy, onChange }: VariationListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);

  const addVariation = () => {
    const id = `var-${Date.now()}`;
    const newVar: ResponseVariation = {
      id,
      status_code: 200,
      headers: {},
      body: '',
      delay: null,
      weight: null,
      condition: null,
      callbacks: [],
    };
    onChange([...variations, newVar]);
    setEditingId(id);
  };

  const removeVariation = (id: string) => {
    onChange(variations.filter((v) => v.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const updateVariation = (updated: ResponseVariation) => {
    onChange(variations.map((v) => (v.id === updated.id ? updated : v)));
  };

  return (
    <div>
      {variations.map((v) => (
        <div key={v.id} style={{ marginBottom: 6 }}>
          {editingId === v.id ? (
            <VariationEditor
              variation={v}
              strategy={strategy}
              onChange={updateVariation}
              onClose={() => setEditingId(null)}
            />
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 8px',
                background: 'var(--bg-inset)',
                border: '1px solid var(--border)',
                borderRadius: 4,
                cursor: 'pointer',
              }}
              onClick={() => setEditingId(v.id)}
            >
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-0)', flex: 1 }}>
                {v.id}
              </span>
              {strategy === 'conditional' && v.condition && (
                <span style={{ fontSize: 10, color: 'var(--text-2)', fontFamily: 'var(--font-mono, monospace)' }}>
                  {v.condition}
                </span>
              )}
              {strategy === 'random' && v.weight != null && (
                <span style={{ fontSize: 10, color: 'var(--text-2)' }}>
                  w:{v.weight}
                </span>
              )}
              <span style={{ fontSize: 11, color: statusColor(v.status_code) }}>
                {v.status_code}
              </span>
              <button
                onClick={(e) => { e.stopPropagation(); removeVariation(v.id); }}
                style={removeBtnStyle}
                title="Remove variation"
              >
                x
              </button>
            </div>
          )}
        </div>
      ))}
      <button onClick={addVariation} style={addBtnStyle}>
        + Add Variation
      </button>
    </div>
  );
}

function statusColor(code: number): string {
  if (code < 300) return 'var(--green)';
  if (code < 400) return 'var(--yellow)';
  return 'var(--red)';
}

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
