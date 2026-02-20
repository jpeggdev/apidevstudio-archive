import { create } from 'zustand'

export type SidebarSection = 'feed' | 'endpoints' | 'recordings' | 'flows' | 'environments' | 'import-export' | 'tunnel' | 'settings'

interface UiState {
  activeSection: SidebarSection
  sidebarCollapsed: boolean
  setActiveSection: (section: SidebarSection) => void
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
}

export const useUiStore = create<UiState>((set) => ({
  activeSection: 'endpoints',
  sidebarCollapsed: false,
  setActiveSection: (section) => set({ activeSection: section }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
}))
