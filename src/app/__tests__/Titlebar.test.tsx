import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    minimize: vi.fn(),
    toggleMaximize: vi.fn(),
    close: vi.fn(),
  }),
}))

const { Titlebar } = await import('../Titlebar')

describe('Titlebar', () => {
  it('renders brand text', () => {
    render(<Titlebar />)
    expect(screen.getByText('API DEV STUDIO')).toBeInTheDocument()
  })

  it('renders window control buttons', () => {
    render(<Titlebar />)
    expect(screen.getByRole('button', { name: 'Minimize' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Maximize' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })

  it('has drag region attribute', () => {
    render(<Titlebar />)
    const dragRegion = screen.getByText('API DEV STUDIO').closest('[data-tauri-drag-region]')
    expect(dragRegion).toBeInTheDocument()
  })
})
