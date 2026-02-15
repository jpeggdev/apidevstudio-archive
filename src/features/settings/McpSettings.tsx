import React from 'react';
import { useSettingsStore } from '@/shared/stores';
import type { McpLoggingMode } from '@/shared/types';
import { Toggle } from './Toggle';
import { PillSelector } from './PillSelector';
import { NumberInput } from './NumberInput';
import { SettingsRow } from './SettingsRow';

const loggingOptions: { label: string; value: McpLoggingMode }[] = [
  { label: 'Off', value: 'off' },
  { label: 'Rolling', value: 'rolling' },
  { label: 'Persist', value: 'persist' },
];

export function McpSettings() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  if (!settings) return null;

  return (
    <div>
      <SettingsRow label="MCP Port">
        <NumberInput value={settings.mcp_port} min={1} max={65535} onChange={(v) => update({ mcp_port: v })} />
      </SettingsRow>
      <SettingsRow label="Auto-start MCP">
        <Toggle checked={settings.mcp_auto_start} onChange={(v) => update({ mcp_auto_start: v })} />
      </SettingsRow>
      <SettingsRow label="Logging Mode">
        <PillSelector value={settings.mcp_logging_mode} options={loggingOptions} onChange={(v) => update({ mcp_logging_mode: v })} />
      </SettingsRow>
    </div>
  );
}
