import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ContentSidebar } from '../ContentSidebar'
import { useUiStore, useProjectStore } from '@/shared/stores'

describe('ContentSidebar', () => {
  beforeEach(() => {
    useUiStore.setState({ activeSection: 'endpoints', sidebarCollapsed: false })
    useProjectStore.setState({
      projects: [{ id: 'p1', name: 'Test Project', port: 3000, is_running: false }],
      activeProject: { id: 'p1', name: 'Test Project', port: 3000, is_running: false },
    } as any)
  })

  it('shows project name in header', () => {
    render(<ContentSidebar />)
    expect(screen.getByText('Test Project')).toBeInTheDocument()
  })

  it('shows section title', () => {
    render(<ContentSidebar />)
    expect(screen.getByText('ENDPOINTS')).toBeInTheDocument()
  })

  it('hides when collapsed', () => {
    useUiStore.setState({ sidebarCollapsed: true })
    const { container } = render(<ContentSidebar />)
    expect(container.firstChild).toHaveClass('w-0')
  })

  it('shows different section title when section changes', () => {
    useUiStore.setState({ activeSection: 'flows' })
    render(<ContentSidebar />)
    expect(screen.getByText('FLOWS')).toBeInTheDocument()
  })
})
