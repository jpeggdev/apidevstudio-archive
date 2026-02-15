import React from 'react';
import { useUiStore } from '@/shared/stores';
import type { SidebarSection } from '@/shared/stores';
import { SidebarSearch } from './SidebarSearch';
import { EndpointList } from './EndpointList';
import { SettingsPanel } from '@/features/settings/SettingsPanel';
import { EnvironmentManager } from '@/features/environments/EnvironmentManager';
import { ImportPanel } from '@/features/import-export/ImportPanel';
import { TunnelPanel } from '@/features/tunnel/TunnelPanel';
import { RecordingsList } from './RecordingsList';
import { FlowsList } from './FlowsList';

const sectionTitles: Record<SidebarSection, string> = {
  feed: 'Request Feed',
  endpoints: 'Endpoints',
  recordings: 'Recordings',
  flows: 'Flows',
  environments: 'Environments',
  'import-export': 'Import / Export',
  tunnel: 'Tunnel',
  settings: 'Settings',
};

function SectionContent({ section }: { section: SidebarSection }) {
  switch (section) {
    case 'endpoints': return <EndpointList />;
    case 'settings': return <SettingsPanel />;
    case 'environments': return <EnvironmentManager />;
    case 'import-export': return <ImportPanel />;
    case 'tunnel': return <TunnelPanel />;
    case 'recordings': return <RecordingsList />;
    case 'flows': return <FlowsList />;
    case 'feed':
    default:
      return (
        <div style={{ padding: '8px 12px', fontSize: 12, color: 'var(--text-2)' }}>
          Request feed is shown in the main panel.
        </div>
      );
  }
}

export function Sidebar() {
  const activeSection = useUiStore((s) => s.activeSection);

  return (
    <div
      style={{
        width: 220,
        minWidth: 220,
        height: '100%',
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '8px 12px 4px',
          fontSize: 11,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          color: 'var(--text-1)',
        }}
      >
        {sectionTitles[activeSection]}
      </div>
      <SidebarSearch placeholder={`Search ${sectionTitles[activeSection].toLowerCase()}...`} />
      <div style={{ flex: 1, overflowY: 'auto' }}>
        <SectionContent section={activeSection} />
      </div>
    </div>
  );
}
