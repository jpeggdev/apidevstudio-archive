import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FlowNodeInspector } from '../FlowNodeInspector'
import { useFlowStore } from '@/shared/stores/flowStore'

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

const MOCK_FLOW = {
  id: 'f1',
  project_id: 'p1',
  name: 'Login Flow',
  description: 'Handles login requests',
  nodes: [
    { id: 'n1', node_type: 'trigger' as const, config: { type: 'trigger' as const, method: 'POST', path: '/login' } },
    { id: 'n2', node_type: 'response' as const, config: { type: 'response' as const, status_code: 200, headers: null, body: null, delay_ms: null } },
  ],
  edges: [],
  enabled: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('FlowNodeInspector', () => {
  beforeEach(() => {
    useFlowStore.setState({ flows: [MOCK_FLOW], activeFlowId: 'f1', selectedNodeId: null, loading: false })
  })

  it('shows flow-level info when no node selected', () => {
    render(<FlowNodeInspector />)
    expect(screen.getByText('Login Flow')).toBeInTheDocument()
    expect(screen.getByText('Handles login requests')).toBeInTheDocument()
  })

  it('shows empty state when no flow active', () => {
    useFlowStore.setState({ activeFlowId: null })
    render(<FlowNodeInspector />)
    expect(screen.getByText('Select a flow to view details')).toBeInTheDocument()
  })

  it('shows trigger node config when node selected', () => {
    useFlowStore.setState({ selectedNodeId: 'n1' })
    render(<FlowNodeInspector />)
    expect(screen.getByText('Trigger')).toBeInTheDocument()
    expect(screen.getByText('POST')).toBeInTheDocument()
    expect(screen.getByText('/login')).toBeInTheDocument()
  })

  it('shows response node config when node selected', () => {
    useFlowStore.setState({ selectedNodeId: 'n2' })
    render(<FlowNodeInspector />)
    expect(screen.getByText('Response')).toBeInTheDocument()
    expect(screen.getByText('200')).toBeInTheDocument()
  })
})
