import type { Node, Edge } from '@xyflow/react'
import type { FlowNode, FlowEdge, FlowNodeConfig, NodeType } from '@/shared/types'

export interface XyNodeData extends Record<string, unknown> {
  label: string
  nodeType: NodeType
  config: FlowNodeConfig
}

export function backendToXyflow(
  nodes: FlowNode[],
  edges: FlowEdge[],
): { nodes: Node<XyNodeData>[]; edges: Edge[] } {
  const xyNodes: Node<XyNodeData>[] = nodes.map((n, i) => ({
    id: n.id,
    type: n.node_type,
    position: { x: 250 * (i % 4), y: 150 * Math.floor(i / 4) },
    data: {
      label: getLabelForNode(n),
      nodeType: n.node_type,
      config: n.config,
    },
  }))

  const xyEdges: Edge[] = edges.map((e) => ({
    id: e.id,
    source: e.from_node,
    sourceHandle: e.from_port,
    target: e.to_node,
    targetHandle: e.to_port,
    animated: true,
    style: { stroke: 'var(--color-accent)', strokeWidth: 2 },
  }))

  return { nodes: xyNodes, edges: xyEdges }
}

export function xyflowToBackend(
  nodes: Node<XyNodeData>[],
  edges: Edge[],
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const backendNodes: FlowNode[] = nodes.map((n) => ({
    id: n.id,
    node_type: n.data.nodeType,
    config: n.data.config,
  }))

  const backendEdges: FlowEdge[] = edges.map((e) => ({
    id: e.id,
    from_node: e.source,
    from_port: e.sourceHandle ?? 'out',
    to_node: e.target,
    to_port: e.targetHandle ?? 'in',
  }))

  return { nodes: backendNodes, edges: backendEdges }
}

function getLabelForNode(node: FlowNode): string {
  const c = node.config
  switch (c.type) {
    case 'trigger':
      return `${c.method} ${c.path}`
    case 'response':
      return `${c.status_code} Response`
    case 'branch':
      return `Branch (${c.variations.length})`
    case 'action':
      return c.target_url ?? 'Action'
  }
}
