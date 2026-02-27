import { useEffect, useRef } from 'react'
import { useUiStore, useFeedStore, useEndpointStore, type PanelId, type PanelState } from '@/shared/stores'

const STORAGE_KEY_PREFIX = 'apidevstudio-ui-'

interface PersistedState {
  activeSection: string
  sidebarCollapsed: boolean
  selectedEndpointId: string | null
  feedFilters: { types: string[]; errorsOnly: boolean; search: string }
  panels?: Record<PanelId, PanelState>
}

export function useStatePersistence(projectId: string | null) {
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Restore state on project change
  useEffect(() => {
    if (!projectId) return
    const key = STORAGE_KEY_PREFIX + projectId
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return
      const state: PersistedState = JSON.parse(raw)
      if (state.activeSection) useUiStore.getState().setActiveSection(state.activeSection as any)
      if (state.sidebarCollapsed !== undefined) useUiStore.getState().setSidebarCollapsed(state.sidebarCollapsed)
      if (state.selectedEndpointId) useEndpointStore.getState().selectEndpoint(state.selectedEndpointId)
      if (state.feedFilters) useFeedStore.getState().setFilters(state.feedFilters as any)
      if (state.panels) useUiStore.setState({ panels: { ...useUiStore.getState().panels, ...state.panels } })
    } catch {
      // Ignore corrupt state
    }
  }, [projectId])

  // Save state on change (debounced)
  useEffect(() => {
    if (!projectId) return

    const unsubs = [
      useUiStore.subscribe(() => save(projectId)),
      useFeedStore.subscribe(() => save(projectId)),
      useEndpointStore.subscribe(() => save(projectId)),
    ]

    return () => unsubs.forEach((u) => u())
  }, [projectId])

  function save(pid: string) {
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      const uiState = useUiStore.getState()
      const feedState = useFeedStore.getState()
      const endpointState = useEndpointStore.getState()

      const state: PersistedState = {
        activeSection: uiState.activeSection,
        sidebarCollapsed: uiState.sidebarCollapsed,
        selectedEndpointId: endpointState.selectedEndpointId,
        feedFilters: feedState.filters,
        panels: uiState.panels,
      }

      localStorage.setItem(STORAGE_KEY_PREFIX + pid, JSON.stringify(state))
    }, 1000)
  }
}
