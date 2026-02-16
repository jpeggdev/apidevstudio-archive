import { create } from 'zustand';

// --- Types ---

export type TileNode =
  | { type: 'tile'; id: string; flex: number }
  | { type: 'split'; direction: 'h' | 'v'; flex: number; children: TileNode[] };

export type SidebarSection =
  | 'feed'
  | 'endpoints'
  | 'recordings'
  | 'flows'
  | 'environments'
  | 'import-export'
  | 'tunnel'
  | 'settings';

export interface DetachedTile {
  tileId: string;
  windowLabel: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

// --- Tree helpers ---

/** Remove a tile by id, returning the pruned tree and the removed node. */
export function removeTileFromTree(
  tree: TileNode,
  tileId: string,
): { tree: TileNode | null; removed: TileNode | null } {
  if (tree.type === 'tile') {
    if (tree.id === tileId) return { tree: null, removed: tree };
    return { tree, removed: null };
  }

  let removed: TileNode | null = null;
  const newChildren: TileNode[] = [];
  for (const child of tree.children) {
    const result = removeTileFromTree(child, tileId);
    if (result.removed) removed = result.removed;
    if (result.tree) newChildren.push(result.tree);
  }

  if (!removed) return { tree, removed: null };

  // If only one child remains, promote it (collapse the split).
  if (newChildren.length === 1) return { tree: { ...newChildren[0], flex: tree.flex }, removed };
  if (newChildren.length === 0) return { tree: null, removed };

  return { tree: { ...tree, children: newChildren }, removed };
}

/** Check whether a tile exists in the tree. */
export function tileExists(tree: TileNode, tileId: string): boolean {
  if (tree.type === 'tile') return tree.id === tileId;
  return tree.children.some((c) => tileExists(c, tileId));
}

/** Recursively update flex values for a tile and its sibling. */
export function updateFlexInTree(
  tree: TileNode,
  tileId: string,
  flex: number,
  siblingId: string,
  siblingFlex: number,
): TileNode {
  if (tree.type === 'tile') {
    if (tree.id === tileId) return { ...tree, flex };
    if (tree.id === siblingId) return { ...tree, flex: siblingFlex };
    return tree;
  }

  return {
    ...tree,
    children: tree.children.map((c) =>
      updateFlexInTree(c, tileId, flex, siblingId, siblingFlex),
    ),
  };
}

// --- Default layout ---
// feed 1.5 | split-v [ inspector 1.2 / terminal 1 ]

const defaultLayout: TileNode = {
  type: 'split',
  direction: 'h',
  flex: 1,
  children: [
    { type: 'tile', id: 'feed', flex: 1.5 },
    {
      type: 'split',
      direction: 'v',
      flex: 1,
      children: [
        { type: 'tile', id: 'inspector', flex: 1.2 },
        { type: 'tile', id: 'terminal', flex: 1 },
      ],
    },
  ],
};

/** Validate a layout tree is structurally sound (has at least one visible tile). */
function isValidLayout(layout: unknown): layout is TileNode {
  if (!layout || typeof layout !== 'object') return false;
  const node = layout as Record<string, unknown>;
  if (node.type === 'tile') return typeof node.id === 'string' && node.id.length > 0;
  if (node.type === 'split') {
    if (!Array.isArray(node.children) || node.children.length === 0) return false;
    return node.children.some((c: unknown) => isValidLayout(c));
  }
  return false;
}

// --- Store ---

export interface TerminalFontSettings {
  fontSize: number;
  lineHeight: number;
}

const defaultTerminalFont: TerminalFontSettings = {
  fontSize: 13,
  lineHeight: 1.2,
};

interface UiState {
  layout: TileNode;
  activeSection: SidebarSection;
  collapsedSections: Record<string, boolean>;
  maximizedTileId: string | null;
  preMaximizeLayout: TileNode | null;
  detachedTiles: DetachedTile[];
  terminalFont: TerminalFontSettings;

  setLayout: (layout: TileNode) => void;
  setActiveSection: (section: SidebarSection) => void;
  toggleSectionCollapse: (section: string) => void;
  updateTileFlex: (tileId: string, flex: number, siblingId: string, siblingFlex: number) => void;
  toggleTile: (tileId: string, direction?: 'h' | 'v') => void;
  maximizeTile: (tileId: string) => void;
  restoreFromMaximize: () => void;
  minimizeTile: (tileId: string) => void;
  detachTile: (tile: DetachedTile) => void;
  reattachTile: (tileId: string) => void;
  moveTile: (tileId: string, targetSplitDirection: 'h' | 'v', targetIndex: number) => void;
  resetLayout: () => void;
  setTerminalFont: (font: Partial<TerminalFontSettings>) => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  layout: defaultLayout,
  activeSection: 'endpoints',
  collapsedSections: {},
  maximizedTileId: null,
  preMaximizeLayout: null,
  detachedTiles: [],
  terminalFont: defaultTerminalFont,

  setLayout: (layout) => {
    // Validate the layout is structurally sound before applying
    if (!isValidLayout(layout)) {
      set({ layout: defaultLayout });
    } else {
      set({ layout });
    }
  },

  setActiveSection: (section) => set({ activeSection: section }),

  toggleSectionCollapse: (section) =>
    set((s) => ({
      collapsedSections: {
        ...s.collapsedSections,
        [section]: !s.collapsedSections[section],
      },
    })),

  updateTileFlex: (tileId, flex, siblingId, siblingFlex) =>
    set((s) => ({
      layout: updateFlexInTree(s.layout, tileId, flex, siblingId, siblingFlex),
    })),

  toggleTile: (tileId, direction = 'h') => {
    const { layout } = get();
    if (tileExists(layout, tileId)) {
      // Remove the tile
      const { tree } = removeTileFromTree(layout, tileId);
      if (tree) set({ layout: tree });
    } else {
      // Add tile to root split
      const newTile: TileNode = { type: 'tile', id: tileId, flex: 1 };
      if (layout.type === 'split' && layout.direction === direction) {
        set({ layout: { ...layout, children: [...layout.children, newTile] } });
      } else {
        set({
          layout: { type: 'split', direction, flex: 1, children: [layout, newTile] },
        });
      }
    }
  },

  maximizeTile: (tileId) =>
    set((s) => ({
      maximizedTileId: tileId,
      preMaximizeLayout: s.layout,
      layout: { type: 'tile', id: tileId, flex: 1 },
    })),

  restoreFromMaximize: () =>
    set((s) => {
      if (!s.preMaximizeLayout) return s;
      return {
        layout: s.preMaximizeLayout,
        maximizedTileId: null,
        preMaximizeLayout: null,
      };
    }),

  minimizeTile: (tileId) => {
    // Remove tile from layout instead of setting flex to 0 (which breaks layout)
    const { layout } = get();
    const { tree } = removeTileFromTree(layout, tileId);
    if (tree) set({ layout: tree });
  },

  detachTile: (tile) =>
    set((s) => {
      const { tree } = removeTileFromTree(s.layout, tile.tileId);
      return {
        layout: tree ?? s.layout,
        detachedTiles: [...s.detachedTiles, tile],
      };
    }),

  reattachTile: (tileId) =>
    set((s) => {
      const detached = s.detachedTiles.find((t) => t.tileId === tileId);
      if (!detached) return s;
      const newTile: TileNode = { type: 'tile', id: tileId, flex: 1 };
      const layout = s.layout.type === 'split'
        ? { ...s.layout, children: [...s.layout.children, newTile] }
        : { type: 'split' as const, direction: 'h' as const, flex: 1, children: [s.layout, newTile] };
      return {
        layout,
        detachedTiles: s.detachedTiles.filter((t) => t.tileId !== tileId),
      };
    }),

  resetLayout: () =>
    set({
      layout: defaultLayout,
      maximizedTileId: null,
      preMaximizeLayout: null,
      detachedTiles: [],
    }),

  moveTile: (tileId, targetSplitDirection, targetIndex) => {
    const { layout } = get();
    const { tree, removed } = removeTileFromTree(layout, tileId);
    if (!tree || !removed) return;

    const movedTile: TileNode = removed.type === 'tile'
      ? removed
      : { type: 'tile', id: tileId, flex: 1 };

    if (tree.type === 'split' && tree.direction === targetSplitDirection) {
      const children = [...tree.children];
      children.splice(targetIndex, 0, movedTile);
      set({ layout: { ...tree, children } });
    } else {
      const children = targetIndex === 0
        ? [movedTile, tree]
        : [tree, movedTile];
      set({
        layout: { type: 'split', direction: targetSplitDirection, flex: 1, children },
      });
    }
  },

  setTerminalFont: (font) =>
    set((s) => ({ terminalFont: { ...s.terminalFont, ...font } })),
}));
