import React, { useState, useCallback } from 'react';

interface SidebarSearchProps {
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
}

export function SidebarSearch({ placeholder = 'Search...', value, onChange }: SidebarSearchProps) {
  const [internal, setInternal] = useState('');
  const controlled = value !== undefined;
  const current = controlled ? value : internal;

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      if (!controlled) setInternal(v);
      onChange?.(v);
    },
    [controlled, onChange],
  );

  return (
    <div style={{ padding: '8px 8px 4px' }}>
      <input
        type="text"
        value={current}
        onChange={handleChange}
        placeholder={placeholder}
        style={{
          width: '100%',
          height: 26,
          background: 'var(--bg-inset)',
          border: '1px solid var(--border)',
          borderRadius: 4,
          padding: '0 8px',
          fontSize: 12,
          color: 'var(--text-0)',
          outline: 'none',
          boxSizing: 'border-box',
          fontFamily: 'inherit',
        }}
      />
    </div>
  );
}
