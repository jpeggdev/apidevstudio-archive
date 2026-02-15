import React from 'react';
import { useUiStore } from '@/shared/stores';
import type { SidebarSection } from '@/shared/stores';
import { SidebarSearch } from './SidebarSearch';
import { CollapsibleSection } from './CollapsibleSection';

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

function PlaceholderItem({ text }: { text: string }) {
  return (
    <div style={{ fontSize: 12, color: 'var(--text-2)', padding: '4px 0' }}>
      {text}
    </div>
  );
}

function EndpointsContent() {
  return (
    <>
      <CollapsibleSection id="mock" label="Mock" count={3}>
        <PlaceholderItem text="GET /users" />
        <PlaceholderItem text="POST /users" />
        <PlaceholderItem text="GET /users/:id" />
      </CollapsibleSection>
      <CollapsibleSection id="proxy" label="Proxy" count={2}>
        <PlaceholderItem text="ALL /api/*" />
        <PlaceholderItem text="GET /health" />
      </CollapsibleSection>
      <CollapsibleSection id="webhook-listeners" label="Webhook Listeners" count={1}>
        <PlaceholderItem text="POST /webhooks/stripe" />
      </CollapsibleSection>
      <CollapsibleSection id="flows" label="Flows" count={2}>
        <PlaceholderItem text="Auth Flow" />
        <PlaceholderItem text="Onboarding Flow" />
      </CollapsibleSection>
    </>
  );
}

function SectionContent({ section }: { section: SidebarSection }) {
  if (section === 'endpoints') return <EndpointsContent />;

  return (
    <div style={{ padding: '8px 12px', fontSize: 12, color: 'var(--text-2)' }}>
      {sectionTitles[section]} content will appear here.
    </div>
  );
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
