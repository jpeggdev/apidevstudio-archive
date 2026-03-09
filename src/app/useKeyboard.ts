import { useEffect } from 'react'
import { useUiStore, useProjectStore, useServerStore } from '@/shared/stores'
import type { SidebarSection } from '@/shared/stores'

const SECTION_MAP: Record<string, SidebarSection> = {
  '1': 'endpoints',
  '2': 'flows',
  '3': 'environments',
  '4': 'recordings',
  '5': 'tunnel',
  '6': 'settings',
}

export function useKeyboard() {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey

      // Ctrl+1-6: switch sidebar section
      if (mod && SECTION_MAP[e.key]) {
        e.preventDefault()
        useUiStore.getState().setActiveSection(SECTION_MAP[e.key])
        return
      }

      // Ctrl+Enter: toggle server
      if (mod && e.key === 'Enter') {
        e.preventDefault()
        const project = useProjectStore.getState().activeProject
        if (!project) return
        const server = useServerStore.getState()
        if (server.isRunning) {
          server.stop(project.id)
        } else {
          server.start(project.id)
        }
        return
      }

      // Ctrl+B: toggle sidebar
      if (mod && e.key === 'b') {
        e.preventDefault()
        useUiStore.getState().toggleSidebar()
        return
      }

      // Ctrl+,: open settings
      if (mod && e.key === ',') {
        e.preventDefault()
        useUiStore.getState().setActiveSection('settings')
        return
      }

      // Ctrl+=: zoom in
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault()
        useUiStore.getState().zoomIn()
        return
      }

      // Ctrl+-: zoom out
      if (mod && e.key === '-') {
        e.preventDefault()
        useUiStore.getState().zoomOut()
        return
      }

      // Ctrl+0: reset zoom
      if (mod && e.key === '0') {
        e.preventDefault()
        useUiStore.getState().resetZoom()
        return
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
