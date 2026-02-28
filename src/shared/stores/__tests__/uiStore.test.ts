import { describe, it, expect, beforeEach } from 'vitest'
import { useUiStore } from '../uiStore'
import type { PanelId } from '../uiStore'

const defaultPanels = () => ({
  main: { mode: 'normal' as const },
  inspector: { mode: 'normal' as const },
  terminal: { mode: 'normal' as const },
  flow: { mode: 'normal' as const },
})

describe('uiStore', () => {
  beforeEach(() => {
    useUiStore.setState({
      activeSection: 'endpoints',
      sidebarCollapsed: false,
      panels: defaultPanels(),
    })
  })

  it('changes active section', () => {
    useUiStore.getState().setActiveSection('feed')
    expect(useUiStore.getState().activeSection).toBe('feed')
  })

  it('toggles sidebar', () => {
    useUiStore.getState().toggleSidebar()
    expect(useUiStore.getState().sidebarCollapsed).toBe(true)
    useUiStore.getState().toggleSidebar()
    expect(useUiStore.getState().sidebarCollapsed).toBe(false)
  })

  it('sets sidebar collapsed directly', () => {
    useUiStore.getState().setSidebarCollapsed(true)
    expect(useUiStore.getState().sidebarCollapsed).toBe(true)
    useUiStore.getState().setSidebarCollapsed(false)
    expect(useUiStore.getState().sidebarCollapsed).toBe(false)
  })

  describe('panel state', () => {
    it('minimizes a panel', () => {
      useUiStore.getState().minimizePanel('inspector')
      expect(useUiStore.getState().panels.inspector.mode).toBe('minimized')
    })

    it('restores a panel to normal', () => {
      useUiStore.getState().minimizePanel('inspector')
      useUiStore.getState().restorePanel('inspector')
      expect(useUiStore.getState().panels.inspector.mode).toBe('normal')
    })
  })
})
