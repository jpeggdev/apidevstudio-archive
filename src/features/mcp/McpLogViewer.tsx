import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useMcpStore } from '@/shared/stores';

type LogLevel = 'ALL' | 'INFO' | 'WARN' | 'ERROR';

const LEVEL_FILTERS: LogLevel[] = ['ALL', 'INFO', 'WARN', 'ERROR'];

const LEVEL_COLORS: Record<string, string> = {
  INFO: 'var(--accent)',
  WARN: 'var(--yellow)',
  ERROR: 'var(--red)',
  DEBUG: 'var(--text-2)',
};

function getLevelBadgeStyle(level: string): React.CSSProperties {
  const color = LEVEL_COLORS[level] ?? 'var(--text-2)';
  return {
    fontSize: 9,
    fontWeight: 600,
    padding: '1px 4px',
    borderRadius: 2,
    color,
    background: level === 'ERROR' ? 'var(--red-soft)'
      : level === 'WARN' ? 'var(--yellow-soft)'
      : level === 'INFO' ? 'var(--accent-soft)'
      : 'var(--bg-raised)',
    textTransform: 'uppercase',
  };
}

export function McpLogViewer() {
  const { logs, loadLogs, clearLogs } = useMcpStore();
  const [filter, setFilter] = useState<LogLevel>('ALL');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Auto-scroll on new entries
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs]);

  const handleClear = useCallback(() => {
    clearLogs();
  }, [clearLogs]);

  const filtered = filter === 'ALL'
    ? logs
    : logs.filter((l) => l.level.toUpperCase() === filter);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minHeight: 0 }}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 10, color: 'var(--text-2)', textTransform: 'uppercase' }}>Logs</span>
        <button onClick={handleClear} style={clearBtnStyle}>Clear</button>
      </div>

      {/* Level filters */}
      <div style={{ display: 'flex', gap: 4 }}>
        {LEVEL_FILTERS.map((level) => (
          <button
            key={level}
            onClick={() => setFilter(level)}
            style={{
              padding: '2px 6px',
              fontSize: 10,
              fontWeight: 500,
              background: filter === level ? 'var(--bg-raised)' : 'transparent',
              color: filter === level ? 'var(--text-0)' : 'var(--text-2)',
              border: 'none',
              borderRadius: 3,
              cursor: 'pointer',
            }}
          >
            {level}
          </button>
        ))}
      </div>

      {/* Log entries */}
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          background: 'var(--bg-inset)',
          borderRadius: 4,
          padding: 6,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        {filtered.length === 0 ? (
          <span style={{ fontSize: 11, color: 'var(--text-2)', padding: 8, textAlign: 'center' }}>
            No log entries
          </span>
        ) : (
          filtered.map((entry, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 6, fontSize: 11, lineHeight: '18px' }}>
              <span style={{ color: 'var(--text-2)', fontFamily: 'var(--font-mono)', fontSize: 10, flexShrink: 0 }}>
                {new Date(entry.timestamp).toLocaleTimeString()}
              </span>
              <span style={getLevelBadgeStyle(entry.level.toUpperCase())}>
                {entry.level.toUpperCase()}
              </span>
              <span style={{ color: 'var(--text-1)', wordBreak: 'break-word' }}>
                {entry.message}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const clearBtnStyle: React.CSSProperties = {
  padding: '2px 6px',
  fontSize: 10,
  background: 'none',
  color: 'var(--text-2)',
  border: 'none',
  borderRadius: 3,
  cursor: 'pointer',
};
