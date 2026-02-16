import React from 'react';
import { useSettingsStore } from '@/shared/stores';
import { useUiStore } from '@/shared/stores/uiStore';
import { Toggle } from './Toggle';
import { NumberInput } from './NumberInput';
import { SettingsRow } from './SettingsRow';

export function EditorSettings() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const terminalFont = useUiStore((s) => s.terminalFont);
  const setTerminalFont = useUiStore((s) => s.setTerminalFont);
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

      <div style={{ borderTop: '1px solid var(--border)', marginTop: 8, paddingTop: 8 }}>
        <div style={{ fontSize: 11, color: 'var(--text-2)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Terminal</div>
        <SettingsRow label="Font Size" description="Terminal font size in pixels">
          <NumberInput value={terminalFont.fontSize} min={8} max={24} onChange={(v) => setTerminalFont({ fontSize: v })} />
        </SettingsRow>
        <SettingsRow label="Line Height" description="Terminal line height multiplier">
          <input
            type="number"
            value={terminalFont.lineHeight}
            min={1}
            max={2}
            step={0.1}
            onChange={(e) => {
              const n = parseFloat(e.target.value);
              if (!isNaN(n)) setTerminalFont({ lineHeight: n });
            }}
            style={{
              width: 72, padding: '3px 6px', fontSize: 12,
              background: 'var(--bg-inset)', color: 'var(--text-0)',
              border: '1px solid var(--border)', borderRadius: 4,
              fontFamily: 'var(--font-mono)',
            }}
          />
        </SettingsRow>
      </div>
    </div>
  );
}
