import { useCallback, useState, useRef } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useFlowStore } from '@/shared/stores/flowStore'
import { FlowToolbar } from './FlowToolbar'
import { TriggerNode } from './nodes/TriggerNode'
import { ResponseNode } from './nodes/ResponseNode'
import { BranchNode } from './nodes/BranchNode'
import { ActionNode } from './nodes/ActionNode'
import { backendToXyflow, xyflowToBackend, type XyNodeData } from './converters'
import type { FlowNodeConfig, NodeType } from '@/shared/types'
import { Workflow } from 'lucide-react'

const nodeTypes = {
  trigger: TriggerNode,
  response: ResponseNode,
  branch: BranchNode,
  action: ActionNode,
}

interface ContextMenuState {
  x: number
  y: number
  flowX: number
  flowY: number
  nodeId: string | null
}

function FlowEditorInner() {
  const activeFlowId = useFlowStore((s) => s.activeFlowId)
  const flows = useFlowStore((s) => s.flows)
  const updateFlow = useFlowStore((s) => s.update)
  const setSelectedNode = useFlowStore((s) => s.setSelectedNode)
  const activeFlow = flows.find((f) => f.id === activeFlowId)
  const [saving, setSaving] = useState(false)
  const idCounter = useRef(0)
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const reactFlowInstance = useReactFlow()

  const initial = activeFlow
    ? backendToXyflow(activeFlow.nodes, activeFlow.edges)
    : { nodes: [], edges: [] }

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<XyNodeData>>(initial.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initial.edges)

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node<XyNodeData>) => {
      setSelectedNode(node.id)
    },
    [setSelectedNode],
  )

  const onPaneClick = useCallback(() => {
    setSelectedNode(null)
  }, [setSelectedNode])

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge({ ...connection, animated: true, style: { stroke: 'var(--color-accent)', strokeWidth: 2 } }, eds))
    },
    [setEdges],
  )

  const onAddNode = useCallback(
    (type: NodeType, position?: { x: number; y: number }) => {
      idCounter.current += 1
      const id = `node-${Date.now()}-${idCounter.current}`
      const config = getDefaultConfig(type)
      const newNode: Node<XyNodeData> = {
        id,
        type,
        position: position ?? { x: 200 + Math.random() * 100, y: 100 + Math.random() * 100 },
        data: {
          label: type.charAt(0).toUpperCase() + type.slice(1),
          nodeType: type,
          config,
        },
      }
      setNodes((nds) => [...nds, newNode])
    },
    [setNodes],
  )

  const onSave = useCallback(async () => {
    if (!activeFlowId) return
    setSaving(true)
    try {
      const backend = xyflowToBackend(nodes, edges)
      await updateFlow(activeFlowId, { nodes: backend.nodes, edges: backend.edges })
    } catch (e) {
      console.error('Failed to save flow:', e)
    }
    setSaving(false)
  }, [activeFlowId, nodes, edges, updateFlow])

  const handleContextMenu = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault()
      const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
      const screenX = event.clientX - bounds.left
      const screenY = event.clientY - bounds.top
      const flowPos = reactFlowInstance.screenToFlowPosition({ x: event.clientX, y: event.clientY })

      // Check if right-click was on a node
      const target = event.target as HTMLElement
      const nodeEl = target.closest('.react-flow__node')
      const nodeId = nodeEl?.getAttribute('data-id') ?? null

      setContextMenu({
        x: screenX,
        y: screenY,
        flowX: flowPos.x,
        flowY: flowPos.y,
        nodeId,
      })
    },
    [reactFlowInstance],
  )

  const closeContextMenu = useCallback(() => setContextMenu(null), [])

  const handleAddFromMenu = useCallback(
    (type: NodeType) => {
      if (contextMenu) {
        onAddNode(type, { x: contextMenu.flowX, y: contextMenu.flowY })
      }
      setContextMenu(null)
    },
    [contextMenu, onAddNode],
  )

  const handleDeleteNode = useCallback(() => {
    if (contextMenu?.nodeId) {
      setNodes((nds) => nds.filter((n) => n.id !== contextMenu.nodeId))
      setEdges((eds) => eds.filter((e) => e.source !== contextMenu.nodeId && e.target !== contextMenu.nodeId))
    }
    setContextMenu(null)
  }, [contextMenu, setNodes, setEdges])

  const handleDuplicateNode = useCallback(() => {
    if (contextMenu?.nodeId) {
      const source = nodes.find((n) => n.id === contextMenu.nodeId)
      if (source) {
        idCounter.current += 1
        const id = `node-${Date.now()}-${idCounter.current}`
        const newNode: Node<XyNodeData> = {
          ...source,
          id,
          position: { x: source.position.x + 40, y: source.position.y + 40 },
          selected: false,
        }
        setNodes((nds) => [...nds, newNode])
      }
    }
    setContextMenu(null)
  }, [contextMenu, nodes, setNodes])

  if (!activeFlow) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-text-2">
        <Workflow size={32} strokeWidth={1} />
        <span className="text-sm">No flow selected</span>
        <span className="text-sm">Select a flow from the sidebar or create a new one</span>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <FlowToolbar onAddNode={onAddNode} onSave={onSave} saving={saving} />
      <div className="relative flex-1 min-h-0" onClick={closeContextMenu}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          onContextMenu={handleContextMenu}
          nodeTypes={nodeTypes}
          fitView
          className="bg-bg-base"
          defaultEdgeOptions={{ animated: true }}
        >
          <Background gap={16} size={1} color="var(--color-border)" />
          <Controls className="!bg-bg-surface !border-border !shadow-sm" />
        </ReactFlow>

        {contextMenu && (
          <div
            className="absolute z-50 min-w-[160px] rounded border border-border bg-bg-surface py-1 shadow-lg"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            {contextMenu.nodeId ? (
              <>
                <ContextMenuItem label="Delete Node" onClick={handleDeleteNode} />
                <ContextMenuItem label="Duplicate Node" onClick={handleDuplicateNode} />
              </>
            ) : (
              <>
                <ContextMenuItem label="New Trigger" onClick={() => handleAddFromMenu('trigger')} />
                <ContextMenuItem label="New Action" onClick={() => handleAddFromMenu('action')} />
                <ContextMenuItem label="New Response" onClick={() => handleAddFromMenu('response')} />
                <ContextMenuItem label="New Branch" onClick={() => handleAddFromMenu('branch')} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function ContextMenuItem({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full px-3 py-1.5 text-left text-[12px] text-text-1 hover:bg-bg-raised"
    >
      {label}
    </button>
  )
}

export function FlowEditor() {
  const activeFlowId = useFlowStore((s) => s.activeFlowId)
  return (
    <ReactFlowProvider>
      <FlowEditorInner key={activeFlowId ?? 'empty'} />
    </ReactFlowProvider>
  )
}

function getDefaultConfig(type: NodeType): FlowNodeConfig {
  switch (type) {
    case 'trigger':
      return { type: 'trigger', method: 'GET', path: '/api/example' }
    case 'response':
      return { type: 'response', status_code: 200, headers: null, body: null, delay_ms: null }
    case 'branch':
      return { type: 'branch', variations: [] }
    case 'action':
      return { type: 'action', target_url: null, delay_ms: null }
  }
}
