import React, { useState, useEffect } from 'react';
import type { ProxyConfig as ProxyConfigType, ProxyMode, RecordingSession } from '@/shared/types';
import { recordingCommands } from '@/services/tauri';
import { AuthConfig } from './AuthConfig';
import { MockModeConfig } from './MockModeConfig';
import { RecordingControls } from './RecordingControls';

interface ProxyConfigProps {
  config: ProxyConfigType;
  projectId: string;
  onChange: (config: ProxyConfigType) => void;
}

function isBlockedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname;

    if (hostname === 'localhost' || hostname === '::1') return 'Localhost not allowed';

    // Check IPv4 patterns
    const ipv4 = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [, a, b] = ipv4.map(Number);
      if (a === 10) return 'Private IP range (10.x.x.x) not allowed';
      if (a === 172 && b >= 16 && b <= 31) return 'Private IP range (172.16-31.x.x) not allowed';
      if (a === 192 && b === 168) return 'Private IP range (192.168.x.x) not allowed';
      if (a === 127) return 'Loopback address not allowed';
      if (a === 169 && b === 254) return 'Link-local address not allowed';
    }

    return null;
  } catch {
    return 'Invalid URL';
  }
}

const modes: { value: ProxyMode; label: string }[] = [
  { value: 'live', label: 'Live' },
  { value: 'mock', label: 'Mock' },
];

export function ProxyConfig({ config, projectId, onChange }: ProxyConfigProps) {
  const [urlTouched, setUrlTouched] = useState(false);
  const [sessions, setSessions] = useState<RecordingSession[]>([]);
  const [isRecording, setIsRecording] = useState(config.record_responses);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const urlError = config.target_url ? isBlockedUrl(config.target_url) : null;
  const showUrlError = urlTouched && urlError;

  useEffect(() => {
    recordingCommands.getSessions(projectId).then(setSessions).catch(() => {});
  }, [projectId]);

  const update = (partial: Partial<ProxyConfigType>) => {
    onChange({ ...config, ...partial });
  };

  const handleStartRecording = () => {
    setIsRecording(true);
    update({ record_responses: true });
  };

  const handleStopRecording = () => {
    setIsRecording(false);
    update({ record_responses: false });
    recordingCommands.getSessions(projectId).then(setSessions).catch(() => {});
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Target URL */}
      <div>
        <label style={labelStyle}>Target URL</label>
        <input
          type="text"
          value={config.target_url}
          onChange={(e) => update({ target_url: e.target.value })}
          onBlur={() => setUrlTouched(true)}
          placeholder="https://api.example.com"
          style={{
            ...inputStyle,
            borderColor: showUrlError ? 'var(--red)' : 'var(--border)',
          }}
        />
        {showUrlError && (
          <div style={{ fontSize: 11, color: 'var(--red)', marginTop: 2 }}>{urlError}</div>
        )}
      </div>

      {/* Mode */}
      <div>
        <label style={labelStyle}>Mode</label>
        <div style={{ display: 'flex', gap: 0 }}>
          {modes.map((m, i) => {
            const selected = config.mode === m.value;
            return (
              <button
                key={m.value}
                onClick={() => update({ mode: m.value })}
                style={{
                  flex: 1,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: i === 0 ? '4px 0 0 4px' : i === modes.length - 1 ? '0 4px 4px 0' : 0,
                  borderLeft: i > 0 ? 'none' : undefined,
                  background: selected ? 'var(--accent-soft, rgba(99,102,241,0.1))' : 'var(--bg-inset)',
                  color: selected ? 'var(--accent)' : 'var(--text-0)',
                  cursor: 'pointer',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Path Rewrite */}
      <div>
        <label style={labelStyle}>Path Rewrite</label>
        <input
          type="text"
          value={config.path_rewrite ?? ''}
          onChange={(e) => update({ path_rewrite: e.target.value || null })}
          placeholder="/api/v1 (optional)"
          style={inputStyle}
        />
      </div>

      {/* Timeout */}
      <div>
        <label style={labelStyle}>Timeout</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <input
            type="number"
            value={config.timeout}
            onChange={(e) => update({ timeout: Math.max(0, Number(e.target.value)) })}
            min={0}
            style={{ ...inputStyle, flex: 1 }}
          />
          <span style={{ fontSize: 12, color: 'var(--text-2)' }}>ms</span>
        </div>
      </div>

      {/* Follow Redirects */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <label style={{ ...labelStyle, marginBottom: 0 }}>Follow Redirects</label>
        <button
          onClick={() => update({ follow_redirects: !config.follow_redirects })}
          style={toggleStyle(config.follow_redirects)}
          role="switch"
          aria-checked={config.follow_redirects}
        >
          <span style={toggleKnob(config.follow_redirects)} />
        </button>
      </div>

      {/* Auth */}
      <div>
        <label style={labelStyle}>Authentication</label>
        <AuthConfig value={config.auth} onChange={(auth) => update({ auth })} />
      </div>

      {/* Recording Controls */}
      <div>
        <label style={labelStyle}>Recording</label>
        <RecordingControls
          isRecording={isRecording}
          sessions={sessions}
          onStart={handleStartRecording}
          onStop={handleStopRecording}
        />
      </div>

      {/* Mock Mode Config (shown when mode is 'mock') */}
      {config.mode === 'mock' && (
        <div>
          <label style={labelStyle}>Mock Replay</label>
          <MockModeConfig
            mockSelection={config.mock_selection}
            mockMatch={config.mock_match}
            sessions={sessions}
            selectedSessionId={selectedSessionId}
            onMockSelectionChange={(mock_selection) => update({ mock_selection })}
            onMockMatchChange={(mock_match) => update({ mock_match })}
            onSessionSelect={setSelectedSessionId}
          />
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

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  fontSize: 13,
  fontFamily: 'var(--font-mono, monospace)',
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 4,
  color: 'var(--text-0)',
  outline: 'none',
  boxSizing: 'border-box',
};

function toggleStyle(on: boolean): React.CSSProperties {
  return {
    width: 36,
    height: 20,
    borderRadius: 10,
    border: 'none',
    padding: 2,
    cursor: 'pointer',
    background: on ? 'var(--accent)' : 'var(--border)',
    position: 'relative',
    flexShrink: 0,
  };
}

function toggleKnob(on: boolean): React.CSSProperties {
  return {
    display: 'block',
    width: 16,
    height: 16,
    borderRadius: '50%',
    background: '#fff',
    transition: 'transform 0.15s',
    transform: on ? 'translateX(16px)' : 'translateX(0)',
  };
}
