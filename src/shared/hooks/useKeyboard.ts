import { useEffect } from 'react';
import { useUiStore } from '@/shared/stores';

interface ShortcutHandler {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  handler: () => void;
  context?: 'global' | 'flow' | 'input-excluded';
}

export function useKeyboard() {
  const activeSection = useUiStore((s) => s.activeSection);

  useEffect(() => {
    const shortcuts: ShortcutHandler[] = [
      {
        key: 'k',
        ctrl: true,
        handler: () => {
          const searchInput = document.querySelector('[data-sidebar-search]') as HTMLInputElement;
          searchInput?.focus();
        },
        context: 'global',
      },
      {
        key: 'Escape',
        handler: () => {
          const { maximizedTileId, restoreFromMaximize } = useUiStore.getState();
          if (maximizedTileId) {
            restoreFromMaximize();
          }
        },
        context: 'global',
      },
      {
        key: 'n',
        ctrl: true,
        handler: () => {
          // New endpoint - only when not in an input
        },
        context: 'input-excluded',
      },
      {
        key: 'Delete',
        handler: () => {
          // Delete selected flow node - only in flow context
        },
        context: 'flow',
      },
    ];

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      for (const shortcut of shortcuts) {
        if (shortcut.context === 'input-excluded' && isInput) continue;
        if (shortcut.ctrl && !e.ctrlKey && !e.metaKey) continue;
        if (shortcut.shift && !e.shiftKey) continue;
        if (!shortcut.ctrl && (e.ctrlKey || e.metaKey)) continue;
        if (!shortcut.shift && e.shiftKey && shortcut.key !== 'Escape') continue;

        if (e.key === shortcut.key || e.key === shortcut.key.toUpperCase()) {
          e.preventDefault();
          shortcut.handler();
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSection]);
}
