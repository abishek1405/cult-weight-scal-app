import { create } from 'zustand';
import type { AppSettings } from '../types';
import { DEFAULT_SETTINGS, loadSettings, saveSetting } from '../services/database/settings';

interface SettingsState {
  settings: AppSettings;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  set: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  hydrated: false,

  hydrate: async () => {
    const settings = await loadSettings();
    set({ settings, hydrated: true });
  },

  set: async (key, value) => {
    set({ settings: { ...get().settings, [key]: value } });
    await saveSetting(key, value);
  },
}));
