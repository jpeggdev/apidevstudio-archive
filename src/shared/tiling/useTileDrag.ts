import { useCallback, useEffect, useRef } from 'react';
import { create } from 'zustand';
import { useUiStore, removeTileFromTree, type TileNode } from '@/shared/stores';
import { tileRegistry } from './tileRegistry';

// --- Drag state store ---

interface DragState {
  draggingId: string | null;
  setDragging: (id: string | null) => void;
}

export const useDragStore = create<DragState>((set) => ({
  draggingId: null,
  setDragging: (id) => set({ draggingId: id }),
}));

// --- Tree helpers for drop operations ---

/** Find a tile node in the tree and replace it with a new node. */
function replaceTileInTree(tree: TileNode, tileId: string, replacement: TileNode): TileNode {
  if (tree.type === 'tile') {
    return tree.id === tileId ? replacement : tree;
  }
  return {
    ...tree,
    children: tree.children.map((c) => replaceTileInTree(c, tileId, replacement)),
  };
}

/** Swap two tiles' positions in the tree by id. */
function swapTilesInTree(tree: TileNode, idA: string, idB: string): TileNode {
  // Two-pass: first replace A with a placeholder, then B with A, then placeholder with B.
  const placeholder = `__swap_placeholder_${Date.now()}__`;
  let result = replaceTileInTree(tree, idA, { type: 'tile', id: placeholder, flex: 1 });
  result = replaceTileInTree(result, idB, { type: 'tile', id: idA, flex: 1 });
  result = replaceTileInTree(result, placeholder, { type: 'tile', id: idB, flex: 1 });
  return result;
}

/** Insert a tile next to a target tile by wrapping the target in a split. */
function insertTileNextTo(
  tree: TileNode,
  targetId: string,
  newTile: TileNode,
  direction: 'h' | 'v',
  position: 'before' | 'after',
): TileNode {
  if (tree.type === 'tile') {
    if (tree.id === targetId) {
      const children = position === 'before'
        ? [newTile, { ...tree }]
        : [{ ...tree }, newTile];
      return { type: 'split', direction, flex: tree.flex, children };
    }
    return tree;
  }

  // Check if any direct child is the target — if so and direction matches, insert as sibling
  const targetIdx = tree.children.findIndex(
    (c) => c.type === 'tile' && c.id === targetId,
  );
  if (targetIdx !== -1 && tree.direction === direction) {
    const children = [...tree.children];
    const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
    children.splice(insertIdx, 0, newTile);
    return { ...tree, children };
  }

  return {
    ...tree,
    children: tree.children.map((c) =>
      insertTileNextTo(c, targetId, newTile, direction, position),
    ),
  };
}

/** Execute a drop: remove dragged tile, then insert/swap at target. */
export function executeDrop(
  draggedId: string,
  targetId: string,
  region: 'top' | 'bottom' | 'left' | 'right' | 'center',
) {
  const layout = useUiStore.getState().layout;

  if (region === 'center') {
    // Swap positions
    const newLayout = swapTilesInTree(layout, draggedId, targetId);
    useUiStore.setState({ layout: newLayout });
    return;
  }

  // Edge drop: remove dragged tile, then insert next to target
  const { tree, removed } = removeTileFromTree(layout, draggedId);
  if (!tree || !removed) return;

  const movedTile: TileNode = { type: 'tile', id: draggedId, flex: 1 };

  const directionMap = { top: 'v', bottom: 'v', left: 'h', right: 'h' } as const;
  const positionMap = { top: 'before', bottom: 'after', left: 'before', right: 'after' } as const;

  const newLayout = insertTileNextTo(
    tree,
    targetId,
    movedTile,
    directionMap[region],
    positionMap[region],
  );
  useUiStore.setState({ layout: newLayout });
}

// --- Tile colors (shared with TilePanel) ---
const tileColors: Record<string, string> = {
  feed: 'var(--accent)',
  inspector: 'var(--green, #4ade80)',
  terminal: 'var(--yellow, #facc15)',
};

// --- Drag hook ---

export function useTileDrag(tileId: string, minimized: boolean) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });

  const cleanup = useCallback(() => {
    isDraggingRef.current = false;
    if (overlayRef.current) {
      document.body.removeChild(overlayRef.current);
      overlayRef.current = null;
    }
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    useDragStore.getState().setDragging(null);
  }, []);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (minimized) return;

      // Don't trigger drag on action button clicks
      const target = e.target as HTMLElement;
      if (target.closest('button')) return;

      // Only left click
      if (e.button !== 0) return;

      e.preventDefault();
      startPos.current = { x: e.clientX, y: e.clientY };

      const threshold = 4;
      let dragging = false;

      const title = tileRegistry[tileId]?.title ?? tileId;
      const dotColor = tileColors[tileId] ?? 'var(--text-2)';

      const onMove = (moveEvent: MouseEvent) => {
        const dx = moveEvent.clientX - startPos.current.x;
        const dy = moveEvent.clientY - startPos.current.y;

        if (!dragging && Math.abs(dx) + Math.abs(dy) < threshold) return;

        if (!dragging) {
          dragging = true;
          isDraggingRef.current = true;
          useDragStore.getState().setDragging(tileId);
          document.body.style.cursor = 'grabbing';
          document.body.style.userSelect = 'none';

          // Create floating overlay
          const overlay = document.createElement('div');
          overlay.style.cssText = [
            'position: fixed',
            'pointer-events: none',
            'z-index: 99999',
            'opacity: 0.8',
            'background: var(--bg-raised)',
            'border: 1px solid var(--border)',
            'border-radius: 4px',
            'padding: 0 10px',
            'height: 34px',
            'display: flex',
            'align-items: center',
            'gap: 8px',
            'box-shadow: 0 4px 12px rgba(0,0,0,0.3)',
          ].join(';');

          // Dot
          const dot = document.createElement('div');
          dot.style.cssText = `width:8px;height:8px;border-radius:50%;background:${dotColor};flex-shrink:0`;
          overlay.appendChild(dot);

          // Title text
          const span = document.createElement('span');
          span.textContent = title;
          span.style.cssText = 'font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-1);white-space:nowrap';
          overlay.appendChild(span);

          document.body.appendChild(overlay);
          overlayRef.current = overlay;
        }

        if (overlayRef.current) {
          overlayRef.current.style.left = `${moveEvent.clientX - 40}px`;
          overlayRef.current.style.top = `${moveEvent.clientY - 17}px`;
        }
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        cleanup();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [tileId, minimized, cleanup],
  );

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (isDraggingRef.current) cleanup();
    };
  }, [cleanup]);

  return { onMouseDown };
}
