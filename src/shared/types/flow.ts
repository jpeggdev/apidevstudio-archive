export type NodeType = 'trigger' | 'response' | 'branch' | 'action';
export type FlowRunStatus = 'running' | 'completed' | 'failed' | 'timed_out';
export type StepStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface FlowNode {
  id: string;
  node_type: NodeType;
  config: FlowNodeConfig;
}

export type FlowNodeConfig =
  | { type: 'trigger'; method: string; path: string }
  | { type: 'action'; target_url: string | null; delay_ms: number | null }
  | { type: 'branch'; variations: FlowVariation[] }
  | { type: 'response'; status_code: number; headers: Record<string, string> | null; body: string | null; delay_ms: number | null };

export interface FlowEdge {
  id: string;
  from_node: string;
  from_port: string;
  to_node: string;
  to_port: string;
}

export interface Flow {
  id: string;
  project_id: string;
  name: string;
  description: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface FlowStepResult {
  step_id: string;
  status: StepStatus;
  started_at: string | null;
  completed_at: string | null;
  error: string | null;
}

export interface FlowRun {
  id: string;
  flow_id: string;
  flow_name: string;
  triggered_by: string;
  status: FlowRunStatus;
  steps_status: FlowStepResult[];
  started_at: string | null;
  completed_at: string | null;
}

export interface FlowDraft {
  flow_id: string;
  nodes: string;
  edges: string;
  viewport: string | null;
  updated_at: string;
}

export interface DelayConfig {
  type: 'none' | 'fixed' | 'range';
  value: number;
  min: number;
  max: number;
}

export interface FlowNodeData {
  id: string;
  x: number;
  y: number;
  width: number;
  nodeType: NodeType;
  method: string;
  path: string;
  collapsed: boolean;
  delay: DelayConfig;
  variations: FlowVariation[];
  targetUrl: string | null;
}

export interface FlowVariation {
  id: string;
  label: string;
  weight: number;
  status: number;
  delay_ms: number | null;
}

export interface FlowConnection {
  from: string;
  fromPort: string;
  to: string;
}
