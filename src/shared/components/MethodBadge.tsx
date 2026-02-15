import React from 'react';

const methodColors: Record<string, { bg: string; text: string }> = {
  GET: { bg: 'var(--green-soft)', text: 'var(--green)' },
  POST: { bg: 'var(--accent-soft)', text: 'var(--accent)' },
  PUT: { bg: 'var(--yellow-soft)', text: 'var(--yellow)' },
  PATCH: { bg: 'var(--yellow-soft)', text: 'var(--yellow)' },
  DELETE: { bg: 'var(--red-soft)', text: 'var(--red)' },
  OPTIONS: { bg: 'var(--bg-hover)', text: 'var(--text-1)' },
  HEAD: { bg: 'var(--bg-hover)', text: 'var(--text-1)' },
  WH: { bg: 'var(--purple-soft)', text: 'var(--purple)' },
};

const defaultColors = { bg: 'var(--bg-hover)', text: 'var(--text-1)' };

interface MethodBadgeProps {
  method: string;
  className?: string;
}

export function MethodBadge({ method, className }: MethodBadgeProps) {
  const upper = method.toUpperCase();
  const colors = methodColors[upper] ?? defaultColors;

  return (
    <span
      className={className}
      style={{
        display: 'inline-block',
        fontSize: 9,
        fontWeight: 700,
        fontFamily: 'var(--font-mono)',
        minWidth: 28,
        textAlign: 'center',
        borderRadius: 3,
        padding: '1px 4px',
        textTransform: 'uppercase',
        background: colors.bg,
        color: colors.text,
        lineHeight: 'normal',
      }}
    >
      {upper}
    </span>
  );
}
