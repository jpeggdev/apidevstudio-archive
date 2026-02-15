import { create } from 'zustand';
import type { Project } from '@/shared/types';
import { projectCommands } from '@/services/tauri';
import type { UpdateProjectData } from '@/services/tauri/projects';

interface ProjectState {
  projects: Project[];
  activeProject: Project | null;
  loading: boolean;
  load: () => Promise<void>;
  setActive: (id: string) => Promise<void>;
  create: (name: string, port: number) => Promise<Project>;
  update: (id: string, data: UpdateProjectData) => Promise<void>;
  delete: (id: string) => Promise<void>;
  duplicate: (sourceId: string, newName: string) => Promise<Project>;
  archive: (id: string) => Promise<void>;
  restore: (id: string) => Promise<void>;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  activeProject: null,
  loading: true,
  load: async () => {
    const projects = await projectCommands.list();
    set({ projects, loading: false });
  },
  setActive: async (id) => {
    const project = await projectCommands.get(id);
    set({ activeProject: project });
  },
  create: async (name, port) => {
    const project = await projectCommands.create(name, port);
    set((s) => ({ projects: [...s.projects, project] }));
    return project;
  },
  update: async (id, data) => {
    const updated = await projectCommands.update(id, data);
    set((s) => ({
      projects: s.projects.map((p) => (p.id === id ? updated : p)),
      activeProject: s.activeProject?.id === id ? updated : s.activeProject,
    }));
  },
  delete: async (id) => {
    await projectCommands.delete(id);
    set((s) => ({
      projects: s.projects.filter((p) => p.id !== id),
      activeProject: s.activeProject?.id === id ? null : s.activeProject,
    }));
  },
  duplicate: async (sourceId, newName) => {
    const project = await projectCommands.duplicate(sourceId, newName);
    set((s) => ({ projects: [...s.projects, project] }));
    return project;
  },
  archive: async (id) => {
    await projectCommands.archive(id);
    set((s) => ({
      projects: s.projects.map((p) => (p.id === id ? { ...p, archived: true } : p)),
      activeProject: s.activeProject?.id === id ? null : s.activeProject,
    }));
  },
  restore: async (id) => {
    await projectCommands.unarchive(id);
    set((s) => ({
      projects: s.projects.map((p) => (p.id === id ? { ...p, archived: false } : p)),
    }));
  },
}));
