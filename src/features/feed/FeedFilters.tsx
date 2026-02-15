import React from 'react';
import type { HttpMethod } from '@/shared/types';

const METHOD_CHIPS: HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE'];

interface FeedFiltersProps {
  activeMethod: HttpMethod | undefined;
  isStarred: boolean | undefined;
  onToggleMethod: (method: HttpMethod) => void;
  onToggleStarred: () => void;
}

const chipBase: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 600,
  fontFamily: 'var(--font-mono)',
  padding: '2px 8px',
  borderRadius: 3,
  cursor: 'pointer',
  border: 'none',
  lineHeight: 'normal',
  userSelect: 'none',
};

function chipStyle(active: boolean): React.CSSProperties {
  return {
    ...chipBase,
    background: active ? 'var(--accent-soft)' : 'var(--bg-raised)',
    color: active ? 'var(--accent)' : 'var(--text-2)',
  };
}

export function FeedFilters({
  activeMethod,
  isStarred,
  onToggleMethod,
  onToggleStarred,
}: FeedFiltersProps) {
  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
      {METHOD_CHIPS.map((m) => (
        <button
          key={m}
          style={chipStyle(activeMethod === m)}
          onClick={() => onToggleMethod(m)}
        >
          {m}
        </button>
      ))}
      <button
        style={chipStyle(isStarred === true)}
        onClick={onToggleStarred}
      >
        Starred
      </button>
    </div>
  );
}
