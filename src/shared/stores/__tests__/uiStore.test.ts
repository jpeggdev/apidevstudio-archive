import { describe, it, expect, beforeEach } from 'vitest'
import { useUiStore } from '../uiStore'

describe('uiStore', () => {
  beforeEach(() => {
    useUiStore.setState({
      activeSection: 'endpoints',
      sidebarCollapsed: false,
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
})
