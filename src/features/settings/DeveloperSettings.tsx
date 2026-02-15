import React from 'react';
import { useSettingsStore } from '@/shared/stores';
import { Toggle } from './Toggle';
import { SettingsRow } from './SettingsRow';

export function DeveloperSettings() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  if (!settings) return null;

  return (
    <div>
      <SettingsRow label="Developer Mode" description="Enables debug features and verbose logging">
        <Toggle checked={settings.developer_mode} onChange={(v) => update({ developer_mode: v })} />
      </SettingsRow>
      <SettingsRow label="Error Reporting">
        <Toggle checked={settings.error_reporting_enabled} onChange={(v) => update({ error_reporting_enabled: v })} />
      </SettingsRow>
    </div>
  );
}
