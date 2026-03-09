import { create } from 'zustand'
import type { Project } from '@/shared/types'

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

interface ProjectDialogState {
  open: boolean
  mode: 'create' | 'edit'
  project?: Project
}

interface UiState {
  activeSection: SidebarSection
  sidebarCollapsed: boolean
  panels: Record<PanelId, PanelState>
  projectDialog: ProjectDialogState
  setActiveSection: (section: SidebarSection) => void
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  minimizePanel: (id: PanelId) => void
  restorePanel: (id: PanelId) => void
  openProjectDialog: (mode: 'create' | 'edit', project?: Project) => void
  closeProjectDialog: () => void
}

export const useUiStore = create<UiState>((set) => ({
  activeSection: 'endpoints',
  sidebarCollapsed: false,
  panels: defaultPanels(),
  projectDialog: { open: false, mode: 'create' },
  setActiveSection: (section) => set({ activeSection: section, sidebarCollapsed: false }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

  minimizePanel: (id) => set((s) => ({
    panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'minimized' } },
  })),

  restorePanel: (id) => set((s) => ({
    panels: { ...s.panels, [id]: { ...s.panels[id], mode: 'normal' } },
  })),

  openProjectDialog: (mode, project) => set({
    projectDialog: { open: true, mode, project },
  }),

  closeProjectDialog: () => set({
    projectDialog: { open: false, mode: 'create' },
  }),
}))
