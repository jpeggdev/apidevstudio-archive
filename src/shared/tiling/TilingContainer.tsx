import React from 'react';
import { useUiStore } from '@/shared/stores';
import { TileSplit } from './TileSplit';
import { TilePanel } from './TilePanel';

export function TilingContainer() {
  const layout = useUiStore((s) => s.layout);

  if (layout.type === 'tile') {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', overflow: 'hidden' }}>
        <TilePanel id={layout.id} flex={layout.flex} />
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', overflow: 'hidden' }}>
      <TileSplit
        direction={layout.direction}
        flex={layout.flex}
        children={layout.children}
      />
    </div>
  );
}
