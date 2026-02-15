import React from 'react';

export interface TileRegistryEntry {
  component: React.ComponentType;
  title: string;
}

function FeedPlaceholder() {
  return React.createElement('div', { style: { padding: 16, color: 'var(--text-2)' } }, 'Request Feed');
}

function InspectorPlaceholder() {
  return React.createElement('div', { style: { padding: 16, color: 'var(--text-2)' } }, 'Inspector');
}

function TerminalPlaceholder() {
  return React.createElement('div', { style: { padding: 16, color: 'var(--text-2)' } }, 'Terminal');
}

export const tileRegistry: Record<string, TileRegistryEntry> = {
  feed: { component: FeedPlaceholder, title: 'Request Feed' },
  inspector: { component: InspectorPlaceholder, title: 'Inspector' },
  terminal: { component: TerminalPlaceholder, title: 'Terminal' },
};
