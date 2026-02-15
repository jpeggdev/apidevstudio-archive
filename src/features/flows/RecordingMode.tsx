import React from 'react';
import { CopyPill } from '@/shared/components/CopyPill';

interface CapturedRequest {
  id: string;
  method: string;
  path: string;
  status: number;
  timestamp: string;
}

interface RecordingModeProps {
  isRecording: boolean;
  publicUrl: string | null;
  captures: CapturedRequest[];
  elapsed: number;
  onStop: () => void;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function RecordingMode({ isRecording, publicUrl, captures, elapsed, onStop }: RecordingModeProps) {
  if (!isRecording) return null;

  return (
    <div style={{
      position: 'absolute', top: 52, right: 12,
      background: 'rgba(22, 24, 34, 0.9)', backdropFilter: 'blur(8px)',
      border: '1px solid var(--border)', borderRadius: 8,
      padding: 12, width: 280, zIndex: 10,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{
          width: 8, height: 8, borderRadius: '50%', background: 'var(--red)',
          animation: 'pulse 1s infinite',
        }} />
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--red)' }}>Recording</span>
        <span style={{ fontSize: 11, color: 'var(--text-2)', marginLeft: 'auto' }}>
          {formatElapsed(elapsed)}
        </span>
      </div>

      {/* Public URL */}
      {publicUrl && (
        <div style={{ marginBottom: 8 }}>
          <CopyPill text={publicUrl} />
        </div>
      )}

      {/* Capture list */}
      <div style={{
        maxHeight: 200, overflowY: 'auto',
        borderTop: '1px solid var(--border)', paddingTop: 8,
      }}>
        {captures.length === 0 ? (
          <div style={{ fontSize: 10, color: 'var(--text-2)', textAlign: 'center', padding: 8 }}>
            Waiting for requests...
          </div>
        ) : captures.map((c) => (
          <div key={c.id} style={{
            display: 'flex', gap: 6, alignItems: 'center',
            padding: '3px 0', fontSize: 10, fontFamily: 'var(--font-mono)',
          }}>
            <span style={{ fontWeight: 600, color: 'var(--accent)' }}>{c.method}</span>
            <span style={{ color: 'var(--text-1)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.path}</span>
            <span style={{ color: 'var(--green)' }}>{c.status}</span>
          </div>
        ))}
      </div>

      {/* Stop button */}
      <button onClick={onStop} style={{
        width: '100%', marginTop: 8,
        background: 'var(--red-soft)', color: 'var(--red)',
        border: 'none', borderRadius: 4, padding: '6px 0',
        fontSize: 11, fontWeight: 600, cursor: 'pointer',
      }}>
        Stop Recording
      </button>
    </div>
  );
}
