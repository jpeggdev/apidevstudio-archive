import React from 'react';

interface PulseDotProps {
  color: string;
  size?: number;
  className?: string;
}

export function PulseDot({ color, size = 6, className }: PulseDotProps) {
  return (
    <span
      className={className}
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        animation: 'pulse 2s infinite ease',
      }}
    />
  );
}
