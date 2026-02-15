import { invoke } from './invoke';

export type ValidationStatus = 'pass' | 'fail' | 'warn' | 'skipped';

export interface ValidationResult {
  request_id: string;
  status: ValidationStatus;
  issues: ValidationIssue[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  message: string;
  path: string | null;
}

export interface ContractSummary {
  project_id: string;
  total_checked: number;
  passed: number;
  failed: number;
  warnings: number;
  skipped: number;
  results: ValidationResult[];
}

export type DriftStatusKind = 'unchanged' | 'changed' | 'error';

export interface DriftStatus {
  status: DriftStatusKind;
  message: string;
}

export const contractCommands = {
  validateRequest: (projectId: string, requestId: string) =>
    invoke<ValidationResult>('validate_request_against_contract', { projectId, requestId }),

  validateEndpoint: (projectId: string, endpointId: string) =>
    invoke<ValidationResult[]>('validate_endpoint_contract', { projectId, endpointId }),

  getStatus: (projectId: string) =>
    invoke<ContractSummary>('get_contract_status', { projectId }),

  setSpec: (projectId: string, specPath?: string | null) =>
    invoke<void>('set_contract_spec', { projectId, specPath }),

  importFromUrl: (projectId: string, url: string) =>
    invoke<void>('import_contract_from_url', { projectId, url }),

  checkDrift: (projectId: string) =>
    invoke<DriftStatus>('check_contract_drift', { projectId }),
};
