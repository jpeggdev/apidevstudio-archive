import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TooltipProvider } from '@/shared/components/ui/tooltip'
import { ActivityRail } from '../ActivityRail'
import { useUiStore } from '@/shared/stores'

describe('ActivityRail', () => {
  beforeEach(() => {
    useUiStore.setState({ activeSection: 'endpoints', sidebarCollapsed: false })
  })

  it('renders all navigation buttons', () => {
    render(<TooltipProvider><ActivityRail /></TooltipProvider>)
    expect(screen.getByLabelText('Request Feed')).toBeInTheDocument()
    expect(screen.getByLabelText('Endpoints')).toBeInTheDocument()
    expect(screen.getByLabelText('Recordings')).toBeInTheDocument()
    expect(screen.getByLabelText('Flows')).toBeInTheDocument()
    expect(screen.getByLabelText('Environments')).toBeInTheDocument()
    expect(screen.getByLabelText('Import / Export')).toBeInTheDocument()
    expect(screen.getByLabelText('Tunnel')).toBeInTheDocument()
    expect(screen.getByLabelText('Settings')).toBeInTheDocument()
  })

  it('highlights the active section', () => {
    render(<TooltipProvider><ActivityRail /></TooltipProvider>)
    const btn = screen.getByLabelText('Endpoints')
    expect(btn.className).toContain('text-accent')
  })

  it('changes active section on click', async () => {
    const user = userEvent.setup()
    render(<TooltipProvider><ActivityRail /></TooltipProvider>)
    await user.click(screen.getByLabelText('Flows'))
    expect(useUiStore.getState().activeSection).toBe('flows')
  })
})
