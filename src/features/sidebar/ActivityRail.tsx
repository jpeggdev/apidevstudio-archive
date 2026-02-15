import React, { useCallback } from 'react';
import { useUiStore } from '@/shared/stores';
import type { SidebarSection } from '@/shared/stores';
import { RailButton } from './RailButton';

const railItems: { section: SidebarSection; label: string; icon: React.ReactNode }[] = [
  {
    section: 'feed',
    label: 'Request Feed',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <rect x="3" y="3" width="12" height="2" rx="1" fill="currentColor" />
        <rect x="3" y="8" width="12" height="2" rx="1" fill="currentColor" />
        <rect x="3" y="13" width="8" height="2" rx="1" fill="currentColor" />
      </svg>
    ),
  },
  {
    section: 'endpoints',
    label: 'Endpoints',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="6" cy="5" r="1.5" fill="currentColor" />
        <circle cx="10" cy="9" r="1.5" fill="currentColor" />
        <circle cx="8" cy="13" r="1.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    section: 'recordings',
    label: 'Recordings',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="9" cy="9" r="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    section: 'flows',
    label: 'Flows',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <rect x="2" y="3" width="5" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" />
        <rect x="11" y="3" width="5" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" />
        <rect x="6.5" y="11" width="5" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" />
        <path d="M4.5 7v2a2 2 0 002 2h5a2 2 0 002-2V7" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9 11V9" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    section: 'environments',
    label: 'Environments',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <rect x="3" y="3" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M3 7h12" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 7v8" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    section: 'import-export',
    label: 'Import/Export',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M9 3v5M6.5 5.5L9 3l2.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9 15v-5M6.5 12.5L9 15l2.5-2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    section: 'tunnel',
    label: 'Tunnel',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M3 9h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="5" cy="9" r="2" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="13" cy="9" r="2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    section: 'settings',
    label: 'Settings',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <circle cx="9" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M9 2v2M9 14v2M2 9h2M14 9h2M4.2 4.2l1.4 1.4M12.4 12.4l1.4 1.4M4.2 13.8l1.4-1.4M12.4 5.6l1.4-1.4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
];

export function ActivityRail() {
  const activeSection = useUiStore((s) => s.activeSection);
  const setActiveSection = useUiStore((s) => s.setActiveSection);
  const toggleTile = useUiStore((s) => s.toggleTile);

  const handleClick = useCallback(
    (section: SidebarSection) => {
      setActiveSection(section);
      if (section === 'flows') {
        toggleTile('flow-visualizer');
      }
    },
    [setActiveSection, toggleTile],
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        paddingTop: 6,
        width: 48,
        height: '100%',
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border)',
        boxSizing: 'border-box',
      }}
    >
      {railItems.map((item) => (
        <RailButton
          key={item.section}
          icon={item.icon}
          label={item.label}
          isActive={activeSection === item.section}
          onClick={() => handleClick(item.section)}
        />
      ))}
    </div>
  );
}
