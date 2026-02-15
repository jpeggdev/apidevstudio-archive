import React from 'react';
import { PulseDot } from '@/shared/components/PulseDot';
import { FeedFilters } from './FeedFilters';
import type { HttpMethod } from '@/shared/types';

interface FeedHeaderProps {
  count: number;
  activeMethod: HttpMethod | undefined;
  isStarred: boolean | undefined;
  searchTerm: string;
  onToggleMethod: (method: HttpMethod) => void;
  onToggleStarred: () => void;
  onSearchChange: (term: string) => void;
}

export function FeedHeader({
  count,
  activeMethod,
  isStarred,
  searchTerm,
  onToggleMethod,
  onToggleStarred,
  onSearchChange,
}: FeedHeaderProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '4px 8px',
        borderBottom: '1px solid var(--border)',
        minHeight: 28,
        flexShrink: 0,
      }}
    >
      {/* Left: live dot + count */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <PulseDot color="var(--green)" />
        <span style={{ fontSize: 11, color: 'var(--text-2)', fontVariantNumeric: 'tabular-nums' }}>
          {count} request{count !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Center: filter chips */}
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
        <FeedFilters
          activeMethod={activeMethod}
          isStarred={isStarred}
          onToggleMethod={onToggleMethod}
          onToggleStarred={onToggleStarred}
        />
      </div>

      {/* Right: search input */}
      <div style={{ flexShrink: 0, position: 'relative' }}>
        <input
          type="text"
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          style={{
            fontSize: 11,
            fontFamily: 'var(--font-mono)',
            padding: '2px 22px 2px 6px',
            border: '1px solid var(--border)',
            borderRadius: 3,
            background: 'var(--bg-raised)',
            color: 'var(--text-1)',
            outline: 'none',
            width: 120,
          }}
        />
        {searchTerm && (
          <button
            onClick={() => onSearchChange('')}
            style={{
              position: 'absolute',
              right: 4,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-2)',
              fontSize: 11,
              padding: 0,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
