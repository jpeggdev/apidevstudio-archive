import { useEffect, useRef } from 'react';
import { useUiStore } from '@/shared/stores';
import { useProjectStore } from '@/shared/stores/projectStore';

const STORAGE_KEY = 'apidevstudio-ui-state';
const DEBOUNCE_MS = 1000;

interface PersistedUiState {
  layout: unknown;
  activeSection: string;
  selectedEndpointId?: string;
  selectedRequestId?: string;
  inspectorTab?: string;
  terminalFont?: { fontSize: number; lineHeight: number };
  activeProjectId?: string;
}

export function useStatePersistence() {
  const layout = useUiStore((s) => s.layout);
  const activeSection = useUiStore((s) => s.activeSection);
  const terminalFont = useUiStore((s) => s.terminalFont);
  const activeProjectId = useProjectStore((s) => s.activeProject?.id);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore on mount — setLayout validates and falls back to default if corrupted
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const state: PersistedUiState = JSON.parse(saved);
        if (state.layout) {
          useUiStore.getState().setLayout(state.layout as any);
        }
        if (state.activeSection) {
          useUiStore.getState().setActiveSection(state.activeSection as any);
        }
        if (state.terminalFont) {
          useUiStore.getState().setTerminalFont(state.terminalFont);
        }
        if (state.activeProjectId) {
          useProjectStore.getState().setActive(state.activeProjectId).catch(() => {});
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  // Save with debounce
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const state: PersistedUiState = {
        layout,
        activeSection,
        terminalFont,
        activeProjectId: activeProjectId ?? undefined,
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Storage full or unavailable
      }
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [layout, activeSection, terminalFont, activeProjectId]);
}
