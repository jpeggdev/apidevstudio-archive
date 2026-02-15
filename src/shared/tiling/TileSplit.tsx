import React from 'react';
import type { TileNode } from '@/shared/stores';
import { ResizeHandle } from './ResizeHandle';
import { TilePanel } from './TilePanel';

interface TileSplitProps {
  direction: 'h' | 'v';
  flex: number;
  children: TileNode[];
}

function renderNode(node: TileNode): React.ReactNode {
  if (node.type === 'tile') {
    return <TilePanel key={node.id} id={node.id} flex={node.flex} />;
  }
  return (
    <TileSplit
      key={`split-${node.direction}-${node.children.map((c) => (c.type === 'tile' ? c.id : 'split')).join('-')}`}
      direction={node.direction}
      flex={node.flex}
      children={node.children}
    />
  );
}

export function TileSplit({ direction, flex, children }: TileSplitProps) {
  return (
    <div
      style={{
        flex,
        display: 'flex',
        flexDirection: direction === 'h' ? 'row' : 'column',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      {children.map((child, i) => (
        <React.Fragment key={i}>
          {i > 0 && <ResizeHandle direction={direction} />}
          {renderNode(child)}
        </React.Fragment>
      ))}
    </div>
  );
}
