import React from 'react';

interface StatusItemProps {
  children: React.ReactNode;
  className?: string;
}

export function StatusItem({ children, className }: StatusItemProps) {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        alignItems: 'center',
        borderRight: '1px solid var(--border)',
        padding: '0 8px',
        fontSize: 11,
        color: 'var(--text-2)',
      }}
    >
      {children}
    </div>
  );
}
