import { invoke } from './invoke';
import type { Project } from '@/shared/types';

/** Partial update data for a project (mirrors Rust UpdateProjectData). */
export interface UpdateProjectData {
  name?: string;
  description?: string;
  port?: number;
  settings?: Project['settings'];
  default_environment_id?: string | null;
}

export const projectCommands = {
  create: (name: string, port: number) =>
    invoke<Project>('create_project', { name, port }),

  get: (id: string) =>
    invoke<Project>('get_project', { id }),

  list: () =>
    invoke<Project[]>('get_projects'),

  update: (id: string, data: UpdateProjectData) =>
    invoke<Project>('update_project', { id, data }),

  delete: (id: string) =>
    invoke<void>('delete_project', { id }),

  restore: (project: Project) =>
    invoke<Project>('restore_project', { project }),

  updateRunningStatus: (id: string, isRunning: boolean) =>
    invoke<void>('update_project_running_status', { id, isRunning }),

  duplicate: (sourceId: string, newName: string) =>
    invoke<Project>('duplicate_project', { sourceId, newName }),

  archive: (id: string) =>
    invoke<void>('archive_project', { id }),

  unarchive: (id: string) =>
    invoke<void>('unarchive_project', { id }),
};
