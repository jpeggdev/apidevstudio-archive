import React from 'react';
import { useSettingsStore } from '@/shared/stores';
import { Toggle } from './Toggle';
import { SettingsRow } from './SettingsRow';

export function EditorSettings() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  if (!settings) return null;

  return (
    <div>
      <SettingsRow label="Scrollbar Always Visible">
        <Toggle checked={settings.scrollbar_always_visible} onChange={(v) => update({ scrollbar_always_visible: v })} />
      </SettingsRow>
      <SettingsRow label="Animations Enabled">
        <Toggle checked={settings.animations_enabled} onChange={(v) => update({ animations_enabled: v })} />
      </SettingsRow>
      <SettingsRow label="Confirm Before Delete">
        <Toggle checked={settings.confirm_before_delete} onChange={(v) => update({ confirm_before_delete: v })} />
      </SettingsRow>
    </div>
  );
}
