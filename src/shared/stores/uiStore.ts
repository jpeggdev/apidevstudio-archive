import { create } from 'zustand'

export type SidebarSection = 'feed' | 'endpoints' | 'recordings' | 'flows' | 'environments' | 'import-export' | 'tunnel' | 'settings'

export type PanelId = 'main' | 'inspector' | 'terminal' | 'flow'
export type PanelMode = 'normal' | 'minimized' | 'maximized' | 'detached'

export interface DetachedRect {
  x: number; y: number; width: number; height: number
}

export interface PanelState {
  mode: PanelMode
  detachedRect?: DetachedRect
}

const DEFAULT_DETACHED_RECT: DetachedRect = { x: 100, y: 100, width: 600, height: 400 }

const defaultPanels = (): Record<PanelId, PanelState> => ({
  main: { mode: 'normal' },
  inspector: { mode: 'normal' },
  terminal: { mode: 'normal' },
  flow: { mode: 'normal' },
})

interface UiState {
  activeSection: SidebarSection
  sidebarCollapsed: boolean
  panels: Record<PanelId, PanelState>
  setActiveSection: (section: SidebarSection) => void
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  minimizePanel: (id: PanelId) => void
  maximizePanel: (id: PanelId) => void
  toggleMaximize: (id: PanelId) => void
  detachPanel: (id: PanelId) => void
  restorePanel: (id: PanelId) => void
  updateDetachedRect: (id: PanelId, rect: DetachedRect) => void
}

export const useUiStore = create<UiState>((set) => ({
  activeSection: 'endpoints',
  sidebarCollapsed: false,
  panels: defaultPanels(),
  setActiveSection: (section) => set({ activeSection: section, sidebarCollapsed: false }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

  minimizePanel: (id) => set((s) => ({
    panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'minimized' } },
  })),

  maximizePanel: (id) => set((s) => {
    const updated = { ...s.panels }
    for (const key of Object.keys(updated) as PanelId[]) {
      if (key !== id && updated[key].mode === 'maximized') {
        updated[key] = { ...updated[key], mode: 'normal' }
      }
    }
    updated[id] = { ...updated[id], mode: 'maximized' }
    return { panels: updated }
  }),

  toggleMaximize: (id) => set((s) => {
    if (s.panels[id].mode === 'maximized') {
      return { panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'normal' } } }
    }
    const updated = { ...s.panels }
    for (const key of Object.keys(updated) as PanelId[]) {
      if (key !== id && updated[key].mode === 'maximized') {
        updated[key] = { ...updated[key], mode: 'normal' }
      }
    }
    updated[id] = { ...updated[id], mode: 'maximized' }
    return { panels: updated }
  }),

  detachPanel: (id) => set((s) => ({
    panels: {
      ...s.panels,
      [id]: {
        mode: 'detached',
        detachedRect: s.panels[id].detachedRect ?? DEFAULT_DETACHED_RECT,
      },
    },
  })),

  restorePanel: (id) => set((s) => ({
    panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'normal' } },
  })),

  updateDetachedRect: (id, rect) => set((s) => ({
    panels: { ...s.panels, [id]: { ...s.panels[id], detachedRect: rect } },
  })),
}))
