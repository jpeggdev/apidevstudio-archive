import { invoke } from './invoke';
import type { Flow, FlowNode, FlowEdge, FlowRun } from '@/shared/types';

/** Data for creating a new flow (mirrors Rust NewFlow). */
export interface NewFlow {
  project_id: string;
  name: string;
  description: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

/** Partial update data for a flow (mirrors Rust UpdateFlowData). */
export interface UpdateFlowData {
  name?: string;
  description?: string;
  nodes?: FlowNode[];
  edges?: FlowEdge[];
  enabled?: boolean;
}

export const flowCommands = {
  create: (newFlow: NewFlow) =>
    invoke<Flow>('create_flow', { newFlow }),

  list: (projectId: string) =>
    invoke<Flow[]>('get_flows', { projectId }),

  update: (id: string, data: UpdateFlowData) =>
    invoke<Flow>('update_flow', { id, data }),

  delete: (id: string) =>
    invoke<void>('delete_flow', { id }),

  activate: (id: string) =>
    invoke<Flow>('activate_flow', { id }),

  deactivate: (id: string) =>
    invoke<Flow>('deactivate_flow', { id }),

  trigger: (id: string) =>
    invoke<string>('trigger_flow', { id }),

  getRuns: (flowId: string, limit?: number) =>
    invoke<FlowRun[]>('get_flow_runs', { flowId, limit }),

  getProjectRuns: (projectId: string, limit?: number) =>
    invoke<FlowRun[]>('get_project_flow_runs', { projectId, limit }),

  clearProjectRuns: (projectId: string) =>
    invoke<void>('clear_project_flow_runs', { projectId }),
};
