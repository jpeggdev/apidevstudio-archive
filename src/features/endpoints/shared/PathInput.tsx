import React, { useState } from 'react';

interface PathInputProps {
  value: string;
  onChange: (value: string) => void;
}

export function PathInput({ value, onChange }: PathInputProps) {
  const [touched, setTouched] = useState(false);
  const isValid = value.startsWith('/');
  const showError = touched && !isValid;

  return (
    <div>
      <input
        type="text"
        value={value}
        placeholder="/api/resource"
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setTouched(true)}
        style={{
          width: '100%',
          padding: '6px 8px',
          fontSize: 13,
          fontFamily: 'var(--font-mono, monospace)',
          background: 'var(--bg-inset)',
          border: `1px solid ${showError ? 'var(--red)' : 'var(--border)'}`,
          borderRadius: 4,
          color: 'var(--text-0)',
          outline: 'none',
          boxSizing: 'border-box',
        }}
      />
      {showError && (
        <div style={{ fontSize: 11, color: 'var(--red)', marginTop: 2 }}>
          Path must start with /
        </div>
      )}
    </div>
  );
}
