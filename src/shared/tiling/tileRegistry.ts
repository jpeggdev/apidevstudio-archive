import React from 'react';
import { Inspector } from '@/features/inspector/Inspector';
import { Terminal } from '@/features/terminal/Terminal';

export interface TileRegistryEntry {
  component: React.ComponentType;
  title: string;
}

function FeedPlaceholder() {
  return React.createElement('div', { style: { padding: 16, color: 'var(--text-2)' } }, 'Request Feed');
}

export const tileRegistry: Record<string, TileRegistryEntry> = {
  feed: { component: FeedPlaceholder, title: 'Request Feed' },
  inspector: { component: Inspector, title: 'Inspector' },
  terminal: { component: Terminal, title: 'Terminal' },
};
