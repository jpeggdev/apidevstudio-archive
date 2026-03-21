import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FlowListView } from '../FlowListView'
import { useFlowStore } from '@/shared/stores/flowStore'
import { useProjectStore } from '@/shared/stores'

vi.mock('@/services/tauri', () => ({
  flowCommands: {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
}))

vi.mock('@/shared/stores', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/stores')>()
  return { ...actual }
})

const MOCK_FLOWS = [
  {
    id: 'f1',
    project_id: 'p1',
    name: 'Login Flow',
    description: 'User login',
    nodes: [{ id: 'n1', node_type: 'trigger' as const, config: { type: 'trigger' as const, method: 'POST', path: '/login' } }],
    edges: [],
    enabled: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'f2',
    project_id: 'p1',
    name: 'Health Check',
    description: '',
    nodes: [],
    edges: [],
    enabled: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

describe('FlowListView', () => {
  beforeEach(() => {
    useFlowStore.setState({ flows: MOCK_FLOWS, activeFlowId: null, selectedNodeId: null, loading: false })
    useProjectStore.setState({ activeProject: { id: 'p1', name: 'Test', port: 3000, created_at: '', updated_at: '' } as any })
  })

  it('renders flow names', () => {
    render(<FlowListView />)
    expect(screen.getByText('Login Flow')).toBeInTheDocument()
    expect(screen.getByText('Health Check')).toBeInTheDocument()
  })

  it('filters flows by search', async () => {
    render(<FlowListView />)
    const input = screen.getByPlaceholderText('Search flows...')
    await userEvent.type(input, 'login')
    expect(screen.getByText('Login Flow')).toBeInTheDocument()
    expect(screen.queryByText('Health Check')).not.toBeInTheDocument()
  })

  it('calls setActive when a flow is clicked', async () => {
    render(<FlowListView />)
    await userEvent.click(screen.getByText('Login Flow'))
    expect(useFlowStore.getState().activeFlowId).toBe('f1')
  })

  it('shows node count per flow', () => {
    render(<FlowListView />)
    expect(screen.getByText('1 node')).toBeInTheDocument()
    expect(screen.getByText(/0 nodes/)).toBeInTheDocument()
  })
})
