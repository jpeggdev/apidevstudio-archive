import { create } from 'zustand';
import { licenseCommands } from '@/services/tauri';

type LicenseTier = 'free' | 'pro';

interface LicenseLimits {
  maxProjects: number;
  maxEndpoints: number;
  maxRequests: number;
}

const FREE_LIMITS: LicenseLimits = {
  maxProjects: 3,
  maxEndpoints: 10,
  maxRequests: 500,
};

const PRO_LIMITS: LicenseLimits = {
  maxProjects: Infinity,
  maxEndpoints: Infinity,
  maxRequests: Infinity,
};

type ProFeature = 'flows' | 'environments' | 'contracts' | 'tunnels' | 'multiple_windows';

interface LicenseState {
  tier: LicenseTier;
  email: string | null;
  loading: boolean;
  limits: LicenseLimits;
  load: () => Promise<void>;
  canUse: (feature: ProFeature) => boolean;
  activateKey: (key: string) => Promise<void>;
  activateEmail: (email: string) => Promise<void>;
  clear: () => Promise<void>;
}

export const useLicenseStore = create<LicenseState>((set, get) => ({
  tier: 'free',
  email: null,
  loading: true,
  limits: FREE_LIMITS,
  load: async () => {
    const info = await licenseCommands.getInfo();
    const tier: LicenseTier = info.status === 'pro' ? 'pro' : 'free';
    set({
      tier,
      email: info.email,
      limits: tier === 'pro' ? PRO_LIMITS : FREE_LIMITS,
      loading: false,
    });
  },
  canUse: (feature) => {
    return get().tier === 'pro';
  },
  activateKey: async (key) => {
    const res = await licenseCommands.activateKey(key);
    if (!res.success) throw new Error(res.error ?? 'Activation failed');
    set({ tier: 'pro', email: res.license?.email ?? null, limits: PRO_LIMITS });
  },
  activateEmail: async (email) => {
    const res = await licenseCommands.activateEmail(email);
    if (!res.success) throw new Error(res.error ?? 'Activation failed');
    set({ tier: 'pro', email: res.license?.email ?? email, limits: PRO_LIMITS });
  },
  clear: async () => {
    await licenseCommands.clear();
    set({ tier: 'free', email: null, limits: FREE_LIMITS });
  },
}));
