import { invoke } from './invoke';
import type { Environment, EnvironmentVariable } from '@/shared/types';

/** Data for creating a new environment (mirrors Rust NewEnvironment). */
export interface NewEnvironment {
  project_id?: string | null;
  name: string;
  variables: EnvironmentVariable[];
}

/** Partial update data for an environment (mirrors Rust UpdateEnvironmentData). */
export interface UpdateEnvironmentData {
  name?: string;
  variables?: EnvironmentVariable[];
  project_id?: string | null;
}

export const environmentCommands = {
  create: (newEnv: NewEnvironment) =>
    invoke<Environment>('create_environment', { newEnv }),

  list: (projectId?: string | null) =>
    invoke<Environment[]>('get_environments', { projectId }),

  getActive: (projectId: string) =>
    invoke<Environment | null>('get_active_environment', { projectId }),

  update: (id: string, data: UpdateEnvironmentData) =>
    invoke<Environment>('update_environment', { id, data }),

  setActive: (projectId: string, environmentId?: string | null) =>
    invoke<void>('set_active_environment', { projectId, environmentId }),

  delete: (id: string) =>
    invoke<void>('delete_environment', { id }),

  duplicate: (id: string, newName: string) =>
    invoke<Environment>('duplicate_environment', { id, newName }),
};
