import React from 'react';
import { useSettingsStore } from '@/shared/stores';
import { Toggle } from './Toggle';
import { SettingsRow } from './SettingsRow';

export function UpdateSettings() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  if (!settings) return null;

  return (
    <div>
      <SettingsRow label="Check for Updates on Launch">
        <Toggle checked={settings.check_updates_on_launch} onChange={(v) => update({ check_updates_on_launch: v })} />
      </SettingsRow>
      <SettingsRow label="Auto-download Updates">
        <Toggle checked={settings.auto_download_updates} onChange={(v) => update({ auto_download_updates: v })} />
      </SettingsRow>
      <SettingsRow label="Auto-install Updates">
        <Toggle checked={settings.auto_install_updates} onChange={(v) => update({ auto_install_updates: v })} />
      </SettingsRow>
    </div>
  );
}
