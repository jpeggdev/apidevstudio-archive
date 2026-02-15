import React from 'react';
import type { ResponseType } from '@/shared/types';

interface ResponseEditorProps {
  value: string;
  onChange: (value: string) => void;
  responseType?: ResponseType;
}

export function ResponseEditor({ value, onChange, responseType }: ResponseEditorProps) {
  const isTemplate = responseType === 'conditional';

  return (
    <div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        style={{
          width: '100%',
          minHeight: 200,
          padding: '8px 10px',
          fontSize: 12,
          fontFamily: 'var(--font-mono, monospace)',
          background: 'var(--bg-inset)',
          border: '1px solid var(--border)',
          borderRadius: 4,
          color: 'var(--text-0)',
          outline: 'none',
          resize: 'vertical',
          boxSizing: 'border-box',
          lineHeight: 1.5,
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
        <span style={{ fontSize: 10, color: 'var(--text-2)' }}>
          {isTemplate && 'Supports Handlebars syntax: {{variable}}'}
        </span>
        <span style={{ fontSize: 10, color: 'var(--text-2)' }}>
          {value.length} chars
        </span>
      </div>
    </div>
  );
}
