import type { Callback } from './endpoint';

export type NodeType = 'trigger' | 'response' | 'branch' | 'action';
export type FlowRunStatus = 'running' | 'completed' | 'failed' | 'timed_out';
export type StepStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface Flow {
  id: string;
  project_id: string;
  name: string;
  description: string;
  steps: FlowStep[];
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface FlowStep {
  id: string;
  trigger: FlowTrigger;
  action: FlowAction;
}

export type FlowTrigger =
  | { type: 'incoming_request'; endpoint_id: string }
  | { type: 'delay'; delay_ms: number }
  | { type: 'after_step'; step_id: string };

export type FlowAction =
  | { type: 'mock_response'; endpoint_id: string }
  | { type: 'send_callback'; callback: Callback }
  | { type: 'proxy_forward'; endpoint_id: string };

export interface FlowRun {
  id: string;
  flow_id: string;
  project_id: string;
  status: FlowRunStatus;
  steps_status: StepStatus[];
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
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
  delay: DelayConfig | null;
}

export interface FlowConnection {
  from: string;
  fromPort: string;
  to: string;
}
