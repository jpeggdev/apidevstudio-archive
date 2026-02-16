import React, { useRef, useState, useCallback } from 'react';

interface CopyPillProps {
  text: string;
  className?: string;
}

export function CopyPill({ text, className }: CopyPillProps) {
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  const handleClick = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        if (ref.current) {
          ref.current.style.borderColor = 'var(--border)';
        }
      }, 1500);
    });
  }, [text]);

  return (
    <span
      ref={ref}
      className={className}
      onClick={handleClick}
      tabIndex={-1}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontFamily: 'monospace',
        fontSize: 11,
        padding: '3px 10px',
        borderRadius: 6,
        background: 'var(--bg-raised)',
        border: '1px solid var(--border)',
        cursor: 'pointer',
        transition: 'border-color 0.15s',
        outline: 'none',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--accent)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border)';
      }}
    >
      {copied ? (
        <span style={{ color: 'var(--green)' }}>Copied!</span>
      ) : (
        <>
          <span>{text}</span>
          <span style={{ color: 'var(--text-2)', fontSize: 10 }}>Click to copy</span>
        </>
      )}
    </span>
  );
}
