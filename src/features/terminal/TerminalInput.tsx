import React, { useCallback, useRef, useState } from 'react';
import { useUiStore } from '@/shared/stores/uiStore';

interface TerminalInputProps {
  onSubmit: (value: string) => void;
  onNavigate: (direction: 'up' | 'down') => string | null;
  onComplete: (partial: string) => string[];
  addLine: (line: { type: 'info'; text: string }) => void;
}

export function TerminalInput({ onSubmit, onNavigate, onComplete, addLine }: TerminalInputProps) {
  const terminalFont = useUiStore((s) => s.terminalFont);
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (value.trim()) {
          onSubmit(value);
          setValue('');
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = onNavigate('up');
        if (prev != null) setValue(prev);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = onNavigate('down');
        if (next != null) setValue(next);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const partial = value.trim();
        if (!partial) return;
        const matches = onComplete(partial);
        if (matches.length === 1) {
          setValue(matches[0] + ' ');
        } else if (matches.length > 1) {
          addLine({ type: 'info', text: matches.join('  ') });
        }
      }
    },
    [value, onSubmit, onNavigate, onComplete, addLine],
  );

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '4px 12px 8px',
        fontFamily: 'var(--font-mono)',
        fontSize: terminalFont.fontSize,
        borderTop: '1px solid var(--border)',
      }}
    >
      <span style={{ color: 'var(--accent)', marginRight: 6, userSelect: 'none' }}>&gt;</span>
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        spellCheck={false}
        autoComplete="off"
        style={{
          flex: 1,
          background: 'transparent',
          border: 'none',
          outline: 'none',
          color: 'var(--text-0)',
          fontFamily: 'inherit',
          fontSize: 'inherit',
          padding: 0,
        }}
      />
    </div>
  );
}
