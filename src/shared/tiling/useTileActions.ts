import { useCallback, useEffect } from 'react';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { useUiStore, type TileNode } from '@/shared/stores';
import { tileRegistry } from './tileRegistry';

/** Recursively set flex for a single tile by id. */
function setTileFlexInTree(tree: TileNode, tileId: string, flex: number): TileNode {
  if (tree.type === 'tile') {
    return tree.id === tileId ? { ...tree, flex } : tree;
  }
  return {
    ...tree,
    children: tree.children.map((c) => setTileFlexInTree(c, tileId, flex)),
  };
}

/** Clone a tile as a new sibling within its parent split. */
function cloneTileInTree(tree: TileNode, tileId: string): TileNode {
  if (tree.type === 'tile') return tree;

  // Check if any direct child is the target tile
  const idx = tree.children.findIndex((c) => c.type === 'tile' && c.id === tileId);
  if (idx !== -1) {
    const original = tree.children[idx];
    const clone: TileNode = { type: 'tile', id: `${tileId}-clone-${Date.now()}`, flex: original.flex };
    const newChildren = [...tree.children];
    newChildren.splice(idx + 1, 0, clone);
    return { ...tree, children: newChildren };
  }

  // Recurse into child splits
  return {
    ...tree,
    children: tree.children.map((c) => cloneTileInTree(c, tileId)),
  };
}

export function useTileActions(id: string) {
  const maximizedTileId = useUiStore((s) => s.maximizedTileId);
  const isMaximized = maximizedTileId === id;

  const maximize = useCallback(() => {
    if (isMaximized) {
      useUiStore.getState().restoreFromMaximize();
    } else {
      useUiStore.getState().maximizeTile(id);
    }
  }, [id, isMaximized]);

  const minimize = useCallback(() => {
    useUiStore.getState().minimizeTile(id);
  }, [id]);

  const restore = useCallback(() => {
    useUiStore.setState((s) => ({
      layout: setTileFlexInTree(s.layout, id, 1),
    }));
  }, [id]);

  const detach = useCallback(async () => {
    const title = tileRegistry[id]?.title ?? id;
    const label = `tile-${id}`;

    const webview = new WebviewWindow(label, {
      title,
      width: 600,
      height: 400,
      decorations: true,
    });

    webview.onCloseRequested(() => {
      useUiStore.getState().reattachTile(id);
    });

    useUiStore.getState().detachTile({
      tileId: id,
      windowLabel: label,
      x: 0,
      y: 0,
      width: 600,
      height: 400,
    });
  }, [id]);

  const split = useCallback(() => {
    useUiStore.setState((s) => ({
      layout: cloneTileInTree(s.layout, id),
    }));
  }, [id]);

  // Escape key restores from maximize
  useEffect(() => {
    if (!isMaximized) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        useUiStore.getState().restoreFromMaximize();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isMaximized]);

  return { maximize, minimize, restore, detach, split, isMaximized };
}
