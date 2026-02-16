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
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Nav tabs */}
      <div style={{
        padding: '4px 8px', display: 'flex', flexDirection: 'column', gap: 1,
        borderBottom: '1px solid var(--border)',
      }}>
        {sections.map((s) => (
          <div
            key={s.key}
            onClick={() => setActive(s.key)}
            style={{
              padding: '5px 8px', fontSize: 12, cursor: 'pointer',
              color: active === s.key ? 'var(--text-0)' : 'var(--text-1)',
              background: active === s.key ? 'var(--bg-hover)' : 'transparent',
              fontWeight: active === s.key ? 600 : 400,
              borderRadius: 3,
            }}
          >
            {s.label}
          </div>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 12px' }}>
        <current.Component />
      </div>
    </div>
  );
}
