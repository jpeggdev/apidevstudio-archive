import React from 'react';

export type TerminalTab = 'console' | 'history' | 'logs';

interface TerminalTabsProps {
  active: TerminalTab;
  onSelect: (tab: TerminalTab) => void;
}

const tabs: { key: TerminalTab; label: string }[] = [
  { key: 'console', label: 'Console' },
  { key: 'history', label: 'History' },
  { key: 'logs', label: 'Logs' },
];

export function TerminalTabs({ active, onSelect }: TerminalTabsProps) {
  return (
    <div
      style={{
        display: 'flex',
        borderBottom: '1px solid var(--border)',
        padding: '0 8px',
        gap: 0,
      }}
    >
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onSelect(tab.key)}
          style={{
            background: 'none',
            border: 'none',
            borderBottom: active === tab.key ? '2px solid var(--accent)' : '2px solid transparent',
            padding: '6px 12px',
            fontSize: 12,
            fontFamily: 'var(--font-mono)',
            color: active === tab.key ? 'var(--text-0)' : 'var(--text-2)',
            cursor: 'pointer',
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
