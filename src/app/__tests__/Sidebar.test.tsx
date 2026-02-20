import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Sidebar } from '../Sidebar'
import { useUiStore } from '@/shared/stores'

describe('Sidebar', () => {
  beforeEach(() => {
    useUiStore.setState({ activeSection: 'endpoints', sidebarCollapsed: false })
  })

  it('displays active section name', () => {
    render(<Sidebar />)
    expect(screen.getByText('endpoints')).toBeInTheDocument()
  })

  it('renders nothing when collapsed', () => {
    useUiStore.setState({ sidebarCollapsed: true })
    const { container } = render(<Sidebar />)
    expect(container.firstChild).toBeNull()
  })
})
