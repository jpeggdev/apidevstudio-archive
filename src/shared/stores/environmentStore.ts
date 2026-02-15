import { create } from 'zustand';
import type { Environment, EnvironmentVariable } from '@/shared/types';
import { environmentCommands } from '@/services/tauri';

interface EnvironmentState {
  environments: Environment[];
  activeId: string | null;
  loading: boolean;
  load: (projectId?: string | null) => Promise<void>;
  create: (name: string, projectId?: string | null) => Promise<void>;
  update: (id: string, data: { name?: string; variables?: EnvironmentVariable[] }) => Promise<void>;
  setActive: (projectId: string, envId: string | null) => Promise<void>;
  remove: (id: string) => Promise<void>;
  duplicate: (id: string, newName: string) => Promise<void>;
}

export const useEnvironmentStore = create<EnvironmentState>((set, get) => ({
  environments: [],
  activeId: null,
  loading: true,

  load: async (projectId) => {
    const environments = await environmentCommands.list(projectId);
    let activeId: string | null = null;
    if (projectId) {
      const active = await environmentCommands.getActive(projectId);
      activeId = active?.id ?? null;
    }
    set({ environments, activeId, loading: false });
  },

  create: async (name, projectId) => {
    const env = await environmentCommands.create({
      project_id: projectId ?? null,
      name,
      variables: [],
    });
    set({ environments: [...get().environments, env] });
  },

  update: async (id, data) => {
    const updated = await environmentCommands.update(id, data);
    set({
      environments: get().environments.map((e) => (e.id === id ? updated : e)),
    });
  },

  setActive: async (projectId, envId) => {
    await environmentCommands.setActive(projectId, envId);
    set({ activeId: envId });
  },

  remove: async (id) => {
    await environmentCommands.delete(id);
    const { environments, activeId } = get();
    set({
      environments: environments.filter((e) => e.id !== id),
      activeId: activeId === id ? null : activeId,
    });
  },

  duplicate: async (id, newName) => {
    const env = await environmentCommands.duplicate(id, newName);
    set({ environments: [...get().environments, env] });
  },
}));
