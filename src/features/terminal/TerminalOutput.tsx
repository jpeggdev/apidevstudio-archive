import React, { useEffect, useRef } from 'react';
import type { TerminalLine } from './useTerminalHistory';
import { useUiStore } from '@/shared/stores/uiStore';

const typeColors: Record<TerminalLine['type'], string> = {
  input: 'var(--text-1)',
  output: 'var(--text-0)',
  error: 'var(--red, #e55)',
  success: 'var(--green, #5b5)',
  info: 'var(--accent)',
};

interface TerminalOutputProps {
  lines: TerminalLine[];
}

export function TerminalOutput({ lines }: TerminalOutputProps) {
  const terminalFont = useUiStore((s) => s.terminalFont);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines.length]);

  return (
    <div
      style={{
        flex: 1,
        overflowY: 'auto',
        padding: '8px 12px',
        fontFamily: 'var(--font-mono)',
        fontSize: terminalFont.fontSize,
        lineHeight: terminalFont.lineHeight,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-all',
      }}
    >
      {lines.map((line) => (
        <div key={line.id} style={{ color: typeColors[line.type] }}>
          {line.type === 'input' ? `> ${line.text}` : line.text}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
