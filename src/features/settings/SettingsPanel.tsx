import React, { useState } from 'react';
import { GeneralSettings } from './GeneralSettings';
import { EditorSettings } from './EditorSettings';
import { UpdateSettings } from './UpdateSettings';
import { McpSettings } from './McpSettings';
import { DeveloperSettings } from './DeveloperSettings';
import { AboutSection } from './AboutSection';

const sections = [
  { key: 'general', label: 'General', Component: GeneralSettings },
  { key: 'editor', label: 'Editor', Component: EditorSettings },
  { key: 'updates', label: 'Updates', Component: UpdateSettings },
  { key: 'mcp', label: 'MCP', Component: McpSettings },
  { key: 'developer', label: 'Developer', Component: DeveloperSettings },
  { key: 'about', label: 'About', Component: AboutSection },
] as const;

type SectionKey = (typeof sections)[number]['key'];

export function SettingsPanel() {
  const [active, setActive] = useState<SectionKey>('general');
  const current = sections.find((s) => s.key === active)!;

  return (
    <div style={{
      display: 'flex', height: '100%', background: 'var(--bg-base)',
    }}>
      {/* Left nav */}
      <div style={{
        width: 140, minWidth: 140, borderRight: '1px solid var(--border)',
        padding: '8px 0', display: 'flex', flexDirection: 'column', gap: 1,
      }}>
        {sections.map((s) => (
          <div
            key={s.key}
            onClick={() => setActive(s.key)}
            style={{
              padding: '6px 12px', fontSize: 12, cursor: 'pointer',
              color: active === s.key ? 'var(--text-0)' : 'var(--text-1)',
              background: active === s.key ? 'var(--bg-hover)' : 'transparent',
              fontWeight: active === s.key ? 600 : 400,
              borderRadius: 4, margin: '0 4px',
            }}
          >
            {s.label}
          </div>
        ))}
      </div>

      {/* Right content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
        <div style={{
          fontSize: 13, fontWeight: 600, color: 'var(--text-0)',
          marginBottom: 12, paddingBottom: 8,
          borderBottom: '1px solid var(--border)',
        }}>
          {current.label}
        </div>
        <current.Component />
      </div>
    </div>
  );
}
