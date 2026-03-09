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

const ZOOM_KEY = 'apidevstudio-zoom'
const ZOOM_STEP = 0.05
const ZOOM_MIN = 0.5
const ZOOM_MAX = 1.5
const ZOOM_DEFAULT = 1.0

function loadZoom(): number {
  try {
    const raw = localStorage.getItem(ZOOM_KEY)
    if (raw) {
      const val = parseFloat(raw)
      if (val >= ZOOM_MIN && val <= ZOOM_MAX) return val
    }
  } catch { /* ignore */ }
  return ZOOM_DEFAULT
}

function applyZoom(level: number) {
  document.documentElement.style.zoom = String(level)
  localStorage.setItem(ZOOM_KEY, String(level))
}

interface UiState {
  activeSection: SidebarSection
  sidebarCollapsed: boolean
  panels: Record<PanelId, PanelState>
  projectDialog: ProjectDialogState
  zoomLevel: number
  setActiveSection: (section: SidebarSection) => void
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  minimizePanel: (id: PanelId) => void
  restorePanel: (id: PanelId) => void
  openProjectDialog: (mode: 'create' | 'edit', project?: Project) => void
  closeProjectDialog: () => void
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  setZoom: (level: number) => void
}

export const useUiStore = create<UiState>((set, get) => ({
  activeSection: 'endpoints',
  sidebarCollapsed: false,
  panels: defaultPanels(),
  projectDialog: { open: false, mode: 'create' },
  zoomLevel: loadZoom(),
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

  zoomIn: () => {
    const next = Math.min(ZOOM_MAX, Math.round((get().zoomLevel + ZOOM_STEP) * 100) / 100)
    applyZoom(next)
    set({ zoomLevel: next })
  },

  zoomOut: () => {
    const next = Math.max(ZOOM_MIN, Math.round((get().zoomLevel - ZOOM_STEP) * 100) / 100)
    applyZoom(next)
    set({ zoomLevel: next })
  },

  resetZoom: () => {
    applyZoom(ZOOM_DEFAULT)
    set({ zoomLevel: ZOOM_DEFAULT })
  },

  setZoom: (level) => {
    const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(level * 100) / 100))
    applyZoom(clamped)
    set({ zoomLevel: clamped })
  },
}))
