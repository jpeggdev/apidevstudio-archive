export interface Environment {
  id: string;
  project_id: string | null;
  name: string;
  variables: EnvironmentVariable[];
  created_at: string;
  updated_at: string;
}

export interface EnvironmentVariable {
  key: string;
  value: string;
  is_secret: boolean;
  enabled: boolean;
}
