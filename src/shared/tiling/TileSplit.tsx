import React, { useCallback, useRef, createRef } from 'react';
import type { TileNode } from '@/shared/stores';
import { useUiStore } from '@/shared/stores';
import { ResizeHandle } from './ResizeHandle';
import { TilePanel } from './TilePanel';

interface TileSplitProps {
  direction: 'h' | 'v';
  flex: number;
  children: TileNode[];
}

/** Recursively update flex values of two children within a split that matches `targetChildren`. */
function updateChildrenFlex(
  tree: TileNode,
  targetChildren: TileNode[],
  beforeIdx: number,
  afterIdx: number,
  beforeFlex: number,
  afterFlex: number,
): TileNode {
  if (tree.type === 'tile') return tree;

  if (tree.children === targetChildren) {
    return {
      ...tree,
      children: tree.children.map((child, i) => {
        if (i === beforeIdx) return { ...child, flex: beforeFlex };
        if (i === afterIdx) return { ...child, flex: afterFlex };
        return child;
      }),
    };
  }

  return {
    ...tree,
    children: tree.children.map((c) =>
      updateChildrenFlex(c, targetChildren, beforeIdx, afterIdx, beforeFlex, afterFlex),
    ),
  };
}

function renderNode(
  node: TileNode,
  ref: React.RefObject<HTMLDivElement | null>,
): React.ReactNode {
  if (node.type === 'tile') {
    return (
      <div ref={ref} key={node.id} style={{ flex: node.flex, display: 'flex', minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
        <TilePanel id={node.id} flex={1} />
      </div>
    );
  }

  const key = `split-${node.direction}-${node.children.map((c) => (c.type === 'tile' ? c.id : 'split')).join('-')}`;
  return (
    <div ref={ref} key={key} style={{ flex: node.flex, display: 'flex', minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
      <TileSplit direction={node.direction} flex={1} children={node.children} />
    </div>
  );
}

export function TileSplit({ direction, flex, children }: TileSplitProps) {
  // Stable array of refs, one per child. Re-created when children length changes.
  const refsRef = useRef<React.RefObject<HTMLDivElement | null>[]>([]);
  if (refsRef.current.length !== children.length) {
    refsRef.current = children.map(() => createRef<HTMLDivElement>());
  }
  const childRefs = refsRef.current;

  const makeOnResize = useCallback(
    (beforeIdx: number, afterIdx: number) => (beforeFlex: number, afterFlex: number) => {
      useUiStore.setState((s) => ({
        layout: updateChildrenFlex(s.layout, children, beforeIdx, afterIdx, beforeFlex, afterFlex),
      }));
    },
    [children],
  );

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
          {i > 0 && (
            <ResizeHandle
              direction={direction}
              beforeRef={childRefs[i - 1]}
              afterRef={childRefs[i]}
              beforeFlex={children[i - 1].flex}
              afterFlex={child.flex}
              onResize={makeOnResize(i - 1, i)}
            />
          )}
          {renderNode(child, childRefs[i])}
        </React.Fragment>
      ))}
    </div>
  );
}
