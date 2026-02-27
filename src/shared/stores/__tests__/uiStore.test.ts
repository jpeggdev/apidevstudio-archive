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

    it('maximizes a panel and auto-restores other maximized panel', () => {
      useUiStore.getState().maximizePanel('inspector')
      expect(useUiStore.getState().panels.inspector.mode).toBe('maximized')

      useUiStore.getState().maximizePanel('terminal')
      expect(useUiStore.getState().panels.terminal.mode).toBe('maximized')
      expect(useUiStore.getState().panels.inspector.mode).toBe('normal')
    })

    it('toggleMaximize restores if already maximized', () => {
      useUiStore.getState().toggleMaximize('inspector')
      expect(useUiStore.getState().panels.inspector.mode).toBe('maximized')

      useUiStore.getState().toggleMaximize('inspector')
      expect(useUiStore.getState().panels.inspector.mode).toBe('normal')
    })

    it('toggleMaximize maximizes and auto-restores other maximized panel', () => {
      useUiStore.getState().maximizePanel('inspector')
      useUiStore.getState().toggleMaximize('terminal')
      expect(useUiStore.getState().panels.terminal.mode).toBe('maximized')
      expect(useUiStore.getState().panels.inspector.mode).toBe('normal')
    })

    it('detaches a panel with default rect', () => {
      useUiStore.getState().detachPanel('terminal')
      const panel = useUiStore.getState().panels.terminal
      expect(panel.mode).toBe('detached')
      expect(panel.detachedRect).toEqual({ x: 100, y: 100, width: 600, height: 400 })
    })

    it('detaches a panel preserving existing rect', () => {
      const customRect = { x: 200, y: 300, width: 800, height: 500 }
      useUiStore.getState().detachPanel('terminal')
      useUiStore.getState().updateDetachedRect('terminal', customRect)
      useUiStore.getState().restorePanel('terminal')
      useUiStore.getState().detachPanel('terminal')
      expect(useUiStore.getState().panels.terminal.detachedRect).toEqual(customRect)
    })

    it('restores a panel to normal', () => {
      useUiStore.getState().maximizePanel('inspector')
      useUiStore.getState().restorePanel('inspector')
      expect(useUiStore.getState().panels.inspector.mode).toBe('normal')
    })

    it('updates detached rect', () => {
      useUiStore.getState().detachPanel('flow')
      const newRect = { x: 50, y: 50, width: 400, height: 300 }
      useUiStore.getState().updateDetachedRect('flow', newRect)
      expect(useUiStore.getState().panels.flow.detachedRect).toEqual(newRect)
    })
  })
})
