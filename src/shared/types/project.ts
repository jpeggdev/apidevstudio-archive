export interface Project {
  id: string;
  name: string;
  description: string;
  port: number;
  is_running: boolean;
  archived: boolean;
  settings: ProjectSettings;
  path: string;
  default_environment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectSettings {
  cors: { enabled: boolean };
  https: { enabled: boolean; cert_path: string | null; key_path: string | null };
  logging: { enabled: boolean; max_requests: number };
  webhook: { timeout_ms: number };
  contract_spec_path: string | null;
  contract_spec_url: string | null;
  contract_spec_hash: string | null;
}

export interface CreateProject {
  name: string;
  port: number;
  description?: string;
}
