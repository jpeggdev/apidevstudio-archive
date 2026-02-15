import React, { useEffect, useState, useCallback } from 'react';
import { useRecordingStore, useProjectStore } from '@/shared/stores';

const SPEEDS = [1, 2, 5, 10] as const;

export function RecordingsList() {
  const projectId = useProjectStore((s) => s.activeProject?.id ?? null);
  const {
    sessions,
    selectedSessionId,
    sessionRecordings,
    replayResult,
    loading,
    replaying,
    loadSessions,
    selectSession,
    replay,
  } = useRecordingStore();

  const [targetUrl, setTargetUrl] = useState('');
  const [speed, setSpeed] = useState<number>(1);

  useEffect(() => {
    if (projectId) loadSessions(projectId);
  }, [projectId, loadSessions]);

  const handleSelectSession = useCallback(
    (sessionId: string) => {
      if (selectedSessionId === sessionId) return;
      selectSession(sessionId);
    },
    [selectedSessionId, selectSession],
  );

  const handleReplay = useCallback(async () => {
    if (!selectedSessionId || !targetUrl) return;
    await replay({
      session_id: selectedSessionId,
      target_url: targetUrl,
      speed,
      headers: {},
    });
  }, [selectedSessionId, targetUrl, speed, replay]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '6px 8px',
        }}
      >
        <span style={headerStyle}>Recordings</span>
        <span style={countBadgeStyle}>{sessions.length}</span>
      </div>

      {loading && sessions.length === 0 && (
        <div style={{ padding: '8px 12px', fontSize: 11, color: 'var(--text-2)' }}>
          Loading sessions...
        </div>
      )}

      {!loading && sessions.length === 0 && (
        <div style={{ padding: '8px 12px', fontSize: 11, color: 'var(--text-3)' }}>
          No recording sessions
        </div>
      )}

      {/* Sessions list */}
      {sessions.map((session) => {
        const isSelected = session.session_id === selectedSessionId;
        const truncatedId =
          session.session_id.length > 12
            ? session.session_id.slice(0, 12) + '...'
            : session.session_id;
        const firstTime = new Date(session.first_timestamp).toLocaleTimeString();
        const lastTime = new Date(session.last_timestamp).toLocaleTimeString();

        return (
          <div
            key={session.session_id}
            style={{
              borderLeft: isSelected ? '2px solid var(--accent)' : '2px solid transparent',
              background: isSelected ? 'var(--bg-surface)' : 'transparent',
            }}
          >
            {/* Session row */}
            <div
              onClick={() => handleSelectSession(session.session_id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 8px',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  flex: 1,
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-0)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {truncatedId}
              </span>
              <span style={countBadgeStyle}>{session.request_count}</span>
            </div>

            {/* Time range + endpoint count */}
            <div style={{ padding: '0 8px 4px 12px', fontSize: 10, color: 'var(--text-2)' }}>
              {firstTime} → {lastTime} · {session.endpoint_ids.length} endpoint{session.endpoint_ids.length !== 1 ? 's' : ''}
            </div>

            {/* Expanded: recordings + replay controls */}
            {isSelected && (
              <div style={{ padding: '4px 8px 8px 12px' }}>
                {/* Recordings in session */}
                {sessionRecordings.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 8 }}>
                    {sessionRecordings.map((req) => (
                      <div
                        key={req.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '3px 6px',
                          fontSize: 11,
                          fontFamily: 'var(--font-mono)',
                          background: 'var(--bg-inset)',
                          borderRadius: 3,
                        }}
                      >
                        <span style={{ fontWeight: 700, color: 'var(--accent)', fontSize: 10 }}>
                          {req.method}
                        </span>
                        <span
                          style={{
                            flex: 1,
                            color: 'var(--text-0)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {req.path}
                        </span>
                        <span style={{ color: 'var(--text-2)', fontSize: 10 }}>
                          {req.status_code}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Replay controls */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    padding: '8px 0 0',
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <label style={labelStyle}>Target URL</label>
                  <input
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="http://localhost:3000"
                    style={inputStyle}
                  />

                  <label style={labelStyle}>Speed</label>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {SPEEDS.map((s) => (
                      <button
                        key={s}
                        onClick={() => setSpeed(s)}
                        style={{
                          flex: 1,
                          padding: '3px 0',
                          fontSize: 10,
                          fontWeight: 600,
                          border: speed === s ? '1px solid var(--accent)' : '1px solid var(--border)',
                          borderRadius: 3,
                          cursor: 'pointer',
                          background: speed === s ? 'var(--accent-soft)' : 'var(--bg-inset)',
                          color: speed === s ? 'var(--accent)' : 'var(--text-1)',
                        }}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={handleReplay}
                    disabled={!targetUrl || replaying}
                    style={replayBtnStyle}
                  >
                    {replaying ? 'Replaying...' : 'Replay'}
                  </button>

                  {/* Replay results */}
                  {replayResult && (
                    <div style={{ display: 'flex', gap: 8, fontSize: 11 }}>
                      <span style={{ color: 'var(--green)' }}>
                        {replayResult.completed} completed
                      </span>
                      <span style={{ color: 'var(--red)' }}>
                        {replayResult.failed} failed
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const headerStyle: React.CSSProperties = {
  flex: 1,
  fontSize: 11,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  color: 'var(--text-1)',
};

const countBadgeStyle: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 600,
  background: 'var(--bg-hover)',
  color: 'var(--text-2)',
  borderRadius: 8,
  padding: '0 6px',
  lineHeight: '16px',
  minWidth: 16,
  textAlign: 'center',
};

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  color: 'var(--text-2)',
  textTransform: 'uppercase',
};

const inputStyle: React.CSSProperties = {
  fontSize: 11,
  fontFamily: 'var(--font-mono)',
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
  padding: '4px 6px',
};

const replayBtnStyle: React.CSSProperties = {
  padding: '5px 12px',
  fontSize: 11,
  fontWeight: 600,
  border: 'none',
  borderRadius: 4,
  cursor: 'pointer',
  background: 'var(--accent)',
  color: '#fff',
  alignSelf: 'flex-start',
};
