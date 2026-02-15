import React from 'react';
import type { MockConfig as MockConfigType, ResponseType } from '@/shared/types';
import { ResponseEditor } from './ResponseEditor';
import { StrategyPicker } from './StrategyPicker';
import { VariationList } from './VariationList';
import { CallbackEditor } from './CallbackEditor';
import { HeaderEditor } from '../shared/HeaderEditor';

interface MockConfigProps {
  config: MockConfigType;
  onChange: (config: MockConfigType) => void;
}

const RESPONSE_TYPES: ResponseType[] = ['static', 'sequential', 'random', 'conditional'];

export function MockConfig({ config, onChange }: MockConfigProps) {
  const update = <K extends keyof MockConfigType>(key: K, val: MockConfigType[K]) => {
    onChange({ ...config, [key]: val });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Status + Delay row */}
      <div style={{ display: 'flex', gap: 12 }}>
        <Field label="Status Code" style={{ width: 100 }}>
          <input
            type="number"
            min={100}
            max={599}
            value={config.status_code}
            onChange={(e) => update('status_code', Number(e.target.value))}
            style={inputStyle}
          />
        </Field>
        <Field label="Delay" style={{ width: 120 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <input
              type="number"
              min={0}
              value={config.delay ?? 0}
              onChange={(e) => update('delay', Number(e.target.value) || null)}
              style={inputStyle}
            />
            <span style={{ fontSize: 11, color: 'var(--text-2)' }}>ms</span>
          </div>
        </Field>
      </div>

      {/* Response Type */}
      <Field label="Response Type">
        <select
          value={config.response_type}
          onChange={(e) => update('response_type', e.target.value as ResponseType)}
          style={selectStyle}
        >
          {RESPONSE_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </Field>

      {/* Selection Strategy */}
      <Field label="Selection Strategy">
        <StrategyPicker
          value={config.response_type}
          onChange={(v) => update('response_type', v)}
        />
      </Field>

      {/* Response Body */}
      <Field label="Response Body">
        <ResponseEditor
          value={config.body}
          onChange={(v) => update('body', v)}
          responseType={config.response_type}
        />
      </Field>

      {/* Headers */}
      <Section label="Response Headers">
        <HeaderEditor headers={config.headers} onChange={(h) => update('headers', h)} />
      </Section>

      {/* Variations */}
      <Section label="Variations">
        <VariationList
          variations={config.variations}
          strategy={config.response_type}
          onChange={(v) => update('variations', v)}
        />
      </Section>

      {/* Callbacks */}
      <Section label="Callbacks">
        <CallbackEditor
          callbacks={config.callbacks}
          onChange={(c) => update('callbacks', c)}
        />
      </Section>
    </div>
  );
}

function Field({
  label,
  children,
  style,
}: {
  label: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div style={style}>
      <div style={labelStyle}>{label}</div>
      {children}
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
      <div style={{ ...labelStyle, marginBottom: 8 }}>{label}</div>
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
  padding: '4px 6px',
  fontSize: 12,
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
  boxSizing: 'border-box' as const,
};

const selectStyle: React.CSSProperties = {
  padding: '4px 6px',
  fontSize: 12,
  background: 'var(--bg-inset)',
  border: '1px solid var(--border)',
  borderRadius: 3,
  color: 'var(--text-0)',
  outline: 'none',
};
