import { create } from 'zustand';
import type { AppSettings, Theme } from '@/shared/types';
import { settingsCommands } from '@/services/tauri';
import type { UpdateSettingsData } from '@/services/tauri/settings';

const applyTheme = (theme: Theme) => {
  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
};

interface SettingsState {
  settings: AppSettings | null;
  loading: boolean;
  load: () => Promise<void>;
  update: (data: UpdateSettingsData) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  loading: true,
  load: async () => {
    const settings = await settingsCommands.get();
    applyTheme(settings.theme);
    set({ settings, loading: false });
  },
  update: async (data) => {
    const updated = await settingsCommands.update(data);
    if (data.theme) applyTheme(data.theme);
    set({ settings: updated });
  },
  setTheme: async (theme) => {
    await get().update({ theme });
  },
}));
