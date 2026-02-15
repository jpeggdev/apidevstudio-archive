import React from 'react';
import type { ProxyAuth } from '@/shared/types';
import { HeaderEditor } from '../shared/HeaderEditor';

type AuthType = 'none' | 'bearer' | 'basic' | 'api_key' | 'custom';

interface AuthConfigProps {
  value: ProxyAuth | null;
  onChange: (value: ProxyAuth | null) => void;
}

function getAuthType(auth: ProxyAuth | null): AuthType {
  if (!auth) return 'none';
  return auth.type as AuthType;
}

export function AuthConfig({ value, onChange }: AuthConfigProps) {
  const authType = getAuthType(value);

  const handleTypeChange = (type: AuthType) => {
    switch (type) {
      case 'none':
        onChange(null);
        break;
      case 'bearer':
        onChange({ type: 'bearer', token: '' });
        break;
      case 'basic':
        onChange({ type: 'basic', username: '', password: '' });
        break;
      case 'api_key':
        onChange({ type: 'api_key', header_name: '', token: '' });
        break;
      case 'custom':
        onChange({ type: 'custom', headers: {} } as any);
        break;
    }
  };

  return (
    <div>
      <label style={labelStyle}>Auth Type</label>
      <select
        value={authType}
        onChange={(e) => handleTypeChange(e.target.value as AuthType)}
        style={selectStyle}
      >
        <option value="none">None</option>
        <option value="basic">Basic</option>
        <option value="bearer">Bearer</option>
        <option value="api_key">API Key</option>
        <option value="custom">Custom Headers</option>
      </select>

      {value?.type === 'basic' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <div>
            <label style={labelStyle}>Username</label>
            <input
              type="text"
              value={value.username}
              onChange={(e) => onChange({ ...value, username: e.target.value })}
              placeholder="username"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Password</label>
            <input
              type="password"
              value={value.password}
              onChange={(e) => onChange({ ...value, password: e.target.value })}
              placeholder="password"
              style={inputStyle}
            />
          </div>
        </div>
      )}

      {value?.type === 'bearer' && (
        <div style={{ marginTop: 8 }}>
          <label style={labelStyle}>Token</label>
          <input
            type="text"
            value={value.token}
            onChange={(e) => onChange({ ...value, token: e.target.value })}
            placeholder="Bearer token"
            style={inputStyle}
          />
        </div>
      )}

      {value?.type === 'api_key' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <div>
            <label style={labelStyle}>Header Name</label>
            <input
              type="text"
              value={value.header_name}
              onChange={(e) => onChange({ ...value, header_name: e.target.value })}
              placeholder="X-API-Key"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Value</label>
            <input
              type="text"
              value={value.token}
              onChange={(e) => onChange({ ...value, token: e.target.value })}
              placeholder="api key value"
              style={inputStyle}
            />
          </div>
        </div>
      )}

      {authType === 'custom' && value && 'headers' in value && (
        <div style={{ marginTop: 8 }}>
          <label style={labelStyle}>Custom Headers</label>
          <HeaderEditor
            headers={(value as any).headers}
            onChange={(headers) => onChange({ ...value, headers } as any)}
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
