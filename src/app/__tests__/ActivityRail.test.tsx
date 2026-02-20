import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ActivityRail } from '../ActivityRail'
import { useUiStore } from '@/shared/stores'

function getTriggerButton(name: string) {
  return screen.getAllByRole('button', { name }).find(
    (el) => el.getAttribute('data-slot') === 'tooltip-trigger'
  )!
}

describe('ActivityRail', () => {
  beforeEach(() => {
    useUiStore.setState({ activeSection: 'endpoints', sidebarCollapsed: false })
  })

  it('renders all 8 section buttons', () => {
    render(<ActivityRail />)
    const triggers = screen.getAllByRole('button').filter(
      (el) => el.getAttribute('data-slot') === 'tooltip-trigger'
    )
    expect(triggers).toHaveLength(8)
  })

  it('renders buttons with accessible labels', () => {
    render(<ActivityRail />)
    expect(getTriggerButton('Feed')).toBeInTheDocument()
    expect(getTriggerButton('Endpoints')).toBeInTheDocument()
    expect(getTriggerButton('Settings')).toBeInTheDocument()
  })

  it('updates active section on click', async () => {
    const user = userEvent.setup()
    render(<ActivityRail />)

    await user.click(getTriggerButton('Feed'))
    expect(useUiStore.getState().activeSection).toBe('feed')
  })
})
