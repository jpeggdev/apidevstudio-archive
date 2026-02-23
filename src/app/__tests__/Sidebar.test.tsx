import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Sidebar } from '../Sidebar'
import { useUiStore } from '@/shared/stores'

describe('Sidebar', () => {
  beforeEach(() => {
    useUiStore.setState({ activeSection: 'endpoints', sidebarCollapsed: false })
  })

  it('renders endpoint tabs when section is endpoints', () => {
    render(<Sidebar />)
    expect(screen.getByRole('tab', { name: /mock/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /proxy/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /webhook/i })).toBeInTheDocument()
  })
})
