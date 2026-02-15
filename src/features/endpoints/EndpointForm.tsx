import React from 'react';
import type { Endpoint, HttpMethod } from '@/shared/types';
import { PathInput } from './shared/PathInput';

interface EndpointFormProps {
  endpoint: Endpoint;
  onUpdate: (data: Partial<Pick<Endpoint, 'name' | 'path' | 'method' | 'enabled'>>) => void;
}

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'];

const TYPE_COLORS: Record<string, string> = {
  mock: 'var(--purple)',
  proxy: 'var(--blue)',
  webhook: 'var(--teal)',
};

export function EndpointForm({ endpoint, onUpdate }: EndpointFormProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Type badge + enabled toggle row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            textTransform: 'uppercase',
            color: TYPE_COLORS[endpoint.endpoint_type] ?? 'var(--text-1)',
            background: 'var(--bg-inset)',
            padding: '2px 8px',
            borderRadius: 4,
          }}
        >
          {endpoint.endpoint_type}
        </span>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
          <span style={{ fontSize: 11, color: 'var(--text-1)' }}>Enabled</span>
          <input
            type="checkbox"
            checked={endpoint.enabled}
            onChange={(e) => onUpdate({ enabled: e.target.checked })}
          />
        </label>
      </div>

      {/* Name */}
      <Field label="Name">
        <input
          type="text"
          value={endpoint.name}
          onChange={(e) => onUpdate({ name: e.target.value })}
          style={inputStyle}
        />
      </Field>

      {/* Path */}
      <Field label="Path">
        <PathInput
          value={endpoint.path}
          onChange={(path) => onUpdate({ path })}
        />
      </Field>

      {/* Method */}
      <Field label="Method">
        <select
          value={endpoint.method}
          onChange={(e) => onUpdate({ method: e.target.value as HttpMethod })}
          style={selectStyle}
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={labelStyle}>{label}</div>
      {children}
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  color: 'var(--text-1)',
  textTransform: 'uppercase',
  marginBottom: 4,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  fontSize: 13,
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 4,
  color: 'var(--text-0)',
  outline: 'none',
  boxSizing: 'border-box' as const,
};

const selectStyle: React.CSSProperties = {
  padding: '6px 8px',
  fontSize: 13,
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 4,
  color: 'var(--text-0)',
  outline: 'none',
};
