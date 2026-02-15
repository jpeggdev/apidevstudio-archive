import { create } from 'zustand';
import { contractCommands } from '@/services/tauri';
import type { ContractSummary, DriftStatus, ValidationResult } from '@/services/tauri/contracts';

interface ContractState {
  summary: ContractSummary | null;
  driftStatus: DriftStatus | null;
  specPath: string | null;
  loading: boolean;
  loadStatus: (projectId: string) => Promise<void>;
  setSpec: (projectId: string, specPath: string | null) => Promise<void>;
  importFromUrl: (projectId: string, url: string) => Promise<void>;
  checkDrift: (projectId: string) => Promise<void>;
  validateRequest: (projectId: string, requestId: string) => Promise<ValidationResult>;
}

export const useContractStore = create<ContractState>((set) => ({
  summary: null,
  driftStatus: null,
  specPath: null,
  loading: false,
  loadStatus: async (projectId) => {
    set({ loading: true });
    try {
      const summary = await contractCommands.getStatus(projectId);
      set({ summary, loading: false });
    } catch {
      set({ loading: false });
    }
  },
  setSpec: async (projectId, specPath) => {
    await contractCommands.setSpec(projectId, specPath);
    set({ specPath });
  },
  importFromUrl: async (projectId, url) => {
    set({ loading: true });
    try {
      await contractCommands.importFromUrl(projectId, url);
      set({ loading: false });
    } catch {
      set({ loading: false });
    }
  },
  checkDrift: async (projectId) => {
    try {
      const driftStatus = await contractCommands.checkDrift(projectId);
      set({ driftStatus });
    } catch {
      set({ driftStatus: { status: 'error', message: 'Failed to check drift' } });
    }
  },
  validateRequest: async (projectId, requestId) => {
    return contractCommands.validateRequest(projectId, requestId);
  },
}));
