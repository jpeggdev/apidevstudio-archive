import React from 'react';
import { useSettingsStore } from '@/shared/stores';
import type { Theme } from '@/shared/types';
import { Toggle } from './Toggle';
import { PillSelector } from './PillSelector';
import { NumberInput } from './NumberInput';
import { SettingsRow } from './SettingsRow';

const themeOptions: { label: string; value: Theme }[] = [
  { label: 'Dark', value: 'dark' },
  { label: 'Light', value: 'light' },
  { label: 'System', value: 'system' },
];

export function GeneralSettings() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  if (!settings) return null;

  return (
    <div>
      <SettingsRow label="Theme">
        <PillSelector value={settings.theme} options={themeOptions} onChange={(v) => update({ theme: v })} />
      </SettingsRow>
      <SettingsRow label="Default Port">
        <NumberInput value={settings.default_port} min={1} max={65535} onChange={(v) => update({ default_port: v })} />
      </SettingsRow>
      <SettingsRow label="Close to Tray">
        <Toggle checked={settings.close_to_tray} onChange={(v) => update({ close_to_tray: v })} />
      </SettingsRow>
      <SettingsRow label="Minimize on Start">
        <Toggle checked={settings.minimize_on_start} onChange={(v) => update({ minimize_on_start: v })} />
      </SettingsRow>
      <SettingsRow label="Start on Boot">
        <Toggle checked={settings.start_on_boot} onChange={(v) => update({ start_on_boot: v })} />
      </SettingsRow>
    </div>
  );
}
