import React from 'react';
import type { RecordingSession } from '@/shared/types';

interface RecordingControlsProps {
  isRecording: boolean;
  sessions: RecordingSession[];
  onStart: () => void;
  onStop: () => void;
}

export function RecordingControls({
  isRecording,
  sessions,
  onStart,
  onStop,
}: RecordingControlsProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {isRecording && (
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'var(--red)',
              animation: 'pulse 1.5s ease-in-out infinite',
              flexShrink: 0,
            }}
          />
        )}
        <span style={{ fontSize: 12, color: isRecording ? 'var(--red)' : 'var(--text-2)' }}>
          {isRecording ? 'Recording...' : 'Not recording'}
        </span>
        <button
          onClick={isRecording ? onStop : onStart}
          style={{
            marginLeft: 'auto',
            padding: '5px 12px',
            fontSize: 12,
            fontWeight: 600,
            border: 'none',
            borderRadius: 4,
            cursor: 'pointer',
            background: isRecording ? 'var(--red)' : 'var(--accent)',
            color: '#fff',
          }}
        >
          {isRecording ? 'Stop' : 'Start Recording'}
        </button>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>

      {sessions.length > 0 && (
        <div>
          <label style={labelStyle}>Past Sessions</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {sessions.map((s) => (
              <div
                key={s.session_id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 8px',
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border)',
                  borderRadius: 4,
                  fontSize: 12,
                }}
              >
                <span style={{ color: 'var(--text-0)' }}>
                  {new Date(s.first_timestamp).toLocaleString()}
                </span>
                <span style={{ color: 'var(--text-2)', fontSize: 11 }}>
                  {s.request_count} capture{s.request_count !== 1 ? 's' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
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
