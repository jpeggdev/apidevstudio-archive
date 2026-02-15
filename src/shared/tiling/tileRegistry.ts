import { Inspector } from '@/features/inspector/Inspector';
import { Terminal } from '@/features/terminal/Terminal';
import { RequestFeed } from '@/features/feed/RequestFeed';

export interface TileRegistryEntry {
  component: React.ComponentType;
  title: string;
}

export const tileRegistry: Record<string, TileRegistryEntry> = {
  feed: { component: RequestFeed, title: 'Request Feed' },
  inspector: { component: Inspector, title: 'Inspector' },
  terminal: { component: Terminal, title: 'Terminal' },
};
