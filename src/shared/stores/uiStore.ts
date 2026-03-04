import { create } from 'zustand'

export type SidebarSection = 'feed' | 'endpoints' | 'recordings' | 'flows' | 'environments' | 'import-export' | 'mcp-server' | 'tunnel' | 'settings'

export type PanelId = 'main' | 'inspector' | 'terminal' | 'flow'
export type PanelMode = 'normal' | 'minimized'

export interface PanelState {
  mode: PanelMode
}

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
  restorePanel: (id: PanelId) => void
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

  restorePanel: (id) => set((s) => ({
    panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'normal' } },
  })),
}))
