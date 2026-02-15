import { useMemo } from 'react';
import type { Node, Edge } from '@xyflow/react';

interface ValidationIssue {
  rule: string;
  severity: 'error' | 'warning';
  message: string;
  nodeId?: string;
}

export function useFlowValidation(nodes: Node[], edges: Edge[]): {
  issues: ValidationIssue[];
  isValid: boolean;
  errorCount: number;
  warningCount: number;
} {
  return useMemo(() => {
    const issues: ValidationIssue[] = [];

    // Rule 1: Exactly one Trigger node
    const triggers = nodes.filter((n) => n.type === 'trigger');
    if (triggers.length === 0) {
      issues.push({ rule: 'trigger', severity: 'error', message: 'Flow must have exactly one Trigger node' });
    } else if (triggers.length > 1) {
      issues.push({ rule: 'trigger', severity: 'error', message: `Flow has ${triggers.length} Trigger nodes, expected 1` });
    }

    // Rule 2: No severed connections (edges pointing to non-existent nodes)
    const nodeIds = new Set(nodes.map((n) => n.id));
    for (const edge of edges) {
      if (!nodeIds.has(edge.source)) {
        issues.push({ rule: 'severed', severity: 'error', message: `Connection from deleted node`, nodeId: edge.source });
      }
      if (!nodeIds.has(edge.target)) {
        issues.push({ rule: 'severed', severity: 'error', message: `Connection to deleted node`, nodeId: edge.target });
      }
    }

    // Rule 3: No orphan nodes (nodes with no connections, except trigger)
    for (const node of nodes) {
      if (node.type === 'trigger') continue;
      const hasInput = edges.some((e) => e.target === node.id);
      const hasOutput = edges.some((e) => e.source === node.id);
      if (!hasInput && !hasOutput) {
        issues.push({ rule: 'orphan', severity: 'warning', message: `Orphan node: ${node.data?.path || node.id}`, nodeId: node.id });
      }
    }

    // Rule 4: All output ports connected
    for (const node of nodes) {
      const outputs = edges.filter((e) => e.source === node.id);
      if (node.type === 'trigger' && outputs.length === 0) {
        issues.push({ rule: 'unconnected', severity: 'warning', message: 'Trigger has no outgoing connection', nodeId: node.id });
      }
    }

    // Rule 5: No circular references (DAG check)
    const adjacency = new Map<string, string[]>();
    for (const edge of edges) {
      if (!adjacency.has(edge.source)) adjacency.set(edge.source, []);
      adjacency.get(edge.source)!.push(edge.target);
    }
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    function hasCycle(nodeId: string): boolean {
      visited.add(nodeId);
      recursionStack.add(nodeId);
      for (const neighbor of adjacency.get(nodeId) || []) {
        if (!visited.has(neighbor)) {
          if (hasCycle(neighbor)) return true;
        } else if (recursionStack.has(neighbor)) {
          return true;
        }
      }
      recursionStack.delete(nodeId);
      return false;
    }

    for (const node of nodes) {
      if (!visited.has(node.id) && hasCycle(node.id)) {
        issues.push({ rule: 'cycle', severity: 'error', message: 'Circular reference detected in flow' });
        break;
      }
    }

    const errorCount = issues.filter((i) => i.severity === 'error').length;
    const warningCount = issues.filter((i) => i.severity === 'warning').length;

    return { issues, isValid: errorCount === 0, errorCount, warningCount };
  }, [nodes, edges]);
}
