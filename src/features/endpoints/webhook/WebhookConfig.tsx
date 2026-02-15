import React, { useState } from 'react';
import type { WebhookConfig as WebhookConfigType } from '@/shared/types';
import { HeaderEditor } from '../shared/HeaderEditor';

interface WebhookConfigProps {
  config: WebhookConfigType;
  onChange: (config: WebhookConfigType) => void;
}

function isBlockedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname;

    if (hostname === 'localhost' || hostname === '::1') return 'Localhost not allowed';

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

export function WebhookConfig({ config, onChange }: WebhookConfigProps) {
  const [urlTouched, setUrlTouched] = useState(false);
  const [responseHeaders, setResponseHeaders] = useState<Record<string, string>>({});

  const urlError = config.forward_to ? isBlockedUrl(config.forward_to) : null;
  const showUrlError = urlTouched && urlError;

  const update = (partial: Partial<WebhookConfigType>) => {
    onChange({ ...config, ...partial });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Forward URL */}
      <div>
        <label style={labelStyle}>Forward URL</label>
        <input
          type="text"
          value={config.forward_to ?? ''}
          onChange={(e) => update({ forward_to: e.target.value || null })}
          onBlur={() => setUrlTouched(true)}
          placeholder="https://your-server.com/webhook (optional)"
          style={{
            ...inputStyle,
            borderColor: showUrlError ? 'var(--red)' : 'var(--border)',
          }}
        />
        {showUrlError && (
          <div style={{ fontSize: 11, color: 'var(--red)', marginTop: 2 }}>{urlError}</div>
        )}
      </div>

      {/* Forward Headers */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <label style={{ ...labelStyle, marginBottom: 0 }}>Forward Headers</label>
        <button
          onClick={() => update({ forward_headers: !config.forward_headers })}
          style={toggleStyle(config.forward_headers)}
          role="switch"
          aria-checked={config.forward_headers}
        >
          <span style={toggleKnob(config.forward_headers)} />
        </button>
      </div>

      {/* Auto Respond */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <label style={{ ...labelStyle, marginBottom: 0 }}>Auto Respond</label>
        <button
          onClick={() => update({ auto_respond: !config.auto_respond })}
          style={toggleStyle(config.auto_respond)}
          role="switch"
          aria-checked={config.auto_respond}
        >
          <span style={toggleKnob(config.auto_respond)} />
        </button>
      </div>

      {/* Response Body (shown when auto_respond is on) */}
      {config.auto_respond && (
        <div>
          <label style={labelStyle}>Response Body</label>
          <textarea
            value={config.response_body ?? ''}
            onChange={(e) => update({ response_body: e.target.value || null })}
            placeholder='{"status": "ok"}'
            rows={6}
            style={{
              ...inputStyle,
              resize: 'vertical',
              minHeight: 80,
            }}
          />
        </div>
      )}

      {/* Response Headers */}
      {config.auto_respond && (
        <div>
          <label style={labelStyle}>Response Headers</label>
          <HeaderEditor headers={responseHeaders} onChange={setResponseHeaders} />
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
