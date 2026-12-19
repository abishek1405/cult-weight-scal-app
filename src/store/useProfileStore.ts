import { create } from 'zustand';
import type { UserProfile } from '../types';
import {
  createProfile,
  deleteProfile,
  listProfiles,
  updateProfile,
  type ProfileDraft,
} from '../services/database/profiles';
import { useSettingsStore } from './useSettingsStore';

interface ProfileState {
  profiles: UserProfile[];
  activeProfile: UserProfile | null;
  loading: boolean;
  hydrate: () => Promise<void>;
  create: (draft: ProfileDraft, makeActive?: boolean) => Promise<UserProfile>;
  update: (id: string, patch: Partial<ProfileDraft>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  setActive: (id: string) => Promise<void>;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  activeProfile: null,
  loading: false,

  hydrate: async () => {
    set({ loading: true });
    const profiles = await listProfiles();
    const activeId = useSettingsStore.getState().settings.activeProfileId;
    const activeProfile =
      profiles.find(p => p.id === activeId) ?? profiles[0] ?? null;
    if (activeProfile && activeProfile.id !== activeId) {
      await useSettingsStore.getState().set('activeProfileId', activeProfile.id);
    }
    set({ profiles, activeProfile, loading: false });
  },

  create: async (draft, makeActive = true) => {
    const profile = await createProfile(draft);
    set({ profiles: [...get().profiles, profile] });
    if (makeActive) {
      set({ activeProfile: profile });
      await useSettingsStore.getState().set('activeProfileId', profile.id);
    }
    return profile;
  },

  update: async (id, patch) => {
    const updated = await updateProfile(id, patch);
    if (!updated) return;
    set({
      profiles: get().profiles.map(p => (p.id === id ? updated : p)),
      activeProfile: get().activeProfile?.id === id ? updated : get().activeProfile,
    });
  },

  remove: async id => {
    await deleteProfile(id);
    const profiles = get().profiles.filter(p => p.id !== id);
    const activeProfile =
      get().activeProfile?.id === id ? profiles[0] ?? null : get().activeProfile;
    set({ profiles, activeProfile });
    await useSettingsStore.getState().set('activeProfileId', activeProfile?.id ?? null);
  },

  setActive: async id => {
    const profile = get().profiles.find(p => p.id === id) ?? null;
    set({ activeProfile: profile });
    await useSettingsStore.getState().set('activeProfileId', profile?.id ?? null);
  },
}));
