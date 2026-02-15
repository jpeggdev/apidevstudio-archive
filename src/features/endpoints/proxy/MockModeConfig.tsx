import React from 'react';
import type { MockSelection, RecordingSession } from '@/shared/types';

interface MockModeConfigProps {
  mockSelection: MockSelection;
  mockMatch: Record<string, string> | null;
  sessions: RecordingSession[];
  selectedSessionId: string | null;
  onMockSelectionChange: (value: MockSelection) => void;
  onMockMatchChange: (value: Record<string, string> | null) => void;
  onSessionSelect: (sessionId: string | null) => void;
}

const selections: { value: MockSelection; label: string }[] = [
  { value: 'most_recent', label: 'Most Recent' },
  { value: 'sequential', label: 'Sequential' },
  { value: 'random', label: 'Random' },
  { value: 'match_field', label: 'Match Field' },
];

export function MockModeConfig({
  mockSelection,
  sessions,
  selectedSessionId,
  onMockSelectionChange,
  onSessionSelect,
}: MockModeConfigProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <label style={labelStyle}>Replay Selection</label>
        <div style={{ display: 'flex', gap: 6 }}>
          {selections.map((s) => {
            const selected = mockSelection === s.value;
            return (
              <button
                key={s.value}
                onClick={() => onMockSelectionChange(s.value)}
                style={{
                  flex: '1 1 auto',
                  padding: '6px 8px',
                  fontSize: 12,
                  fontWeight: 600,
                  border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: 6,
                  background: selected ? 'var(--accent-soft, rgba(99,102,241,0.1))' : 'var(--bg-inset)',
                  color: selected ? 'var(--accent)' : 'var(--text-0)',
                  cursor: 'pointer',
                }}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label style={labelStyle}>Recording Session</label>
        {sessions.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-2)', padding: '8px 0' }}>
            No recording sessions available. Record some responses first.
          </div>
        ) : (
          <select
            value={selectedSessionId ?? ''}
            onChange={(e) => onSessionSelect(e.target.value || null)}
            style={selectStyle}
          >
            <option value="">Select a session...</option>
            {sessions.map((s) => (
              <option key={s.session_id} value={s.session_id}>
                {new Date(s.first_timestamp).toLocaleString()} ({s.request_count} captures)
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  color: 'var(--text-1)',
  textTransform: 'uppercase',
  marginBottom: 4,
};

const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  fontSize: 13,
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 4,
  color: 'var(--text-0)',
  outline: 'none',
  boxSizing: 'border-box',
};
