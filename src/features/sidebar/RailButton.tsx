import React, { useCallback } from 'react';

interface RailButtonProps {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
}

const buttonStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  border: 'none',
  background: 'none',
  color: 'var(--text-2)',
  fontSize: 16,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  borderRadius: 4,
  padding: 0,
};

export function RailButton({ icon, label, isActive, onClick }: RailButtonProps) {
  const handleMouseEnter = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    if (!isActive) {
      e.currentTarget.style.background = 'var(--bg-hover)';
      e.currentTarget.style.color = 'var(--text-1)';
    }
  }, [isActive]);

  const handleMouseLeave = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    if (!isActive) {
      e.currentTarget.style.background = 'none';
      e.currentTarget.style.color = 'var(--text-2)';
    }
  }, [isActive]);

  return (
    <button
      style={{
        ...buttonStyle,
        ...(isActive
          ? { background: 'var(--bg-hover)', color: 'var(--accent)' }
          : undefined),
      }}
      title={label}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-label={label}
    >
      {icon}
    </button>
  );
}
