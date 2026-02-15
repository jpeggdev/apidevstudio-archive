import React from 'react';
import { Inspector } from '@/features/inspector/Inspector';
import { Terminal } from '@/features/terminal/Terminal';
import { RequestFeed } from '@/features/feed/RequestFeed';

const FlowVisualizer = React.lazy(() =>
  import('@/features/flows/FlowVisualizer').then((m) => ({ default: m.FlowVisualizer }))
);

export interface TileRegistryEntry {
  component: React.ComponentType;
  title: string;
}

export const tileRegistry: Record<string, TileRegistryEntry> = {
  feed: { component: RequestFeed, title: 'Request Feed' },
  inspector: { component: Inspector, title: 'Inspector' },
  terminal: { component: Terminal, title: 'Terminal' },
  flows: { component: FlowVisualizer, title: 'Flow Visualizer' },
};
