import React from 'react';
import type { RequestSummary } from '@/shared/types';
import { MethodBadge } from '@/shared/components/MethodBadge';

interface FeedRowProps {
  request: RequestSummary;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onToggleStar: (id: string) => void;
}

function statusColor(code: number): string {
  if (code >= 500) return 'var(--red)';
  if (code >= 400) return 'var(--yellow)';
  if (code >= 300) return 'var(--accent)';
  return 'var(--green)';
}

function formatTime(timestamp: string): string {
  try {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return '--:--';
  }
}

function formatDuration(ms: number | null): string {
  if (ms == null) return '-';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

const gridTemplate = '20px 44px 1fr 36px 52px 40px';

export const FeedRow = React.memo(function FeedRow({ request, isSelected, onSelect, onToggleStar }: FeedRowProps) {
  return (
    <div
      role="row"
      tabIndex={0}
      onClick={() => onSelect(request.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect(request.id);
      }}
      style={{
        display: 'grid',
        gridTemplateColumns: gridTemplate,
        alignItems: 'center',
        height: 26,
        padding: '0 8px',
        gap: 6,
        cursor: 'pointer',
        fontSize: 11,
        fontFamily: 'var(--font-mono)',
        background: isSelected ? 'var(--bg-hover)' : undefined,
      }}
      onMouseEnter={(e) => {
        if (!isSelected) e.currentTarget.style.background = 'var(--bg-hover)';
      }}
      onMouseLeave={(e) => {
        if (!isSelected) e.currentTarget.style.background = '';
      }}
    >
      {/* Star */}
      <span
        onClick={(e) => {
          e.stopPropagation();
          onToggleStar(request.id);
        }}
        style={{
          cursor: 'pointer',
          fontSize: 12,
          lineHeight: 1,
          color: request.is_starred ? 'var(--yellow)' : 'var(--text-2)',
          opacity: request.is_starred ? 1 : 0.4,
        }}
      >
        {request.is_starred ? '★' : '☆'}
      </span>

      {/* Method */}
      <MethodBadge method={request.method} />

      {/* Path */}
      <span
        style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          color: 'var(--text-1)',
        }}
      >
        {request.path}
      </span>

      {/* Status */}
      <span
        style={{
          color: statusColor(request.status_code),
          fontWeight: 600,
          textAlign: 'right',
        }}
      >
        {request.status_code}
      </span>

      {/* Duration */}
      <span style={{ color: 'var(--text-2)', textAlign: 'right' }}>
        {formatDuration(request.duration)}
      </span>

      {/* Time */}
      <span style={{ color: 'var(--text-2)', textAlign: 'right' }}>
        {formatTime(request.timestamp)}
      </span>
    </div>
  );
});
