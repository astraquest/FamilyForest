import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type StoredUser = {
  id: string;
  phone?: string | null;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  avatar_uploaded_at: string | null;
  voice_sample_url?: string | null;
  currency?: string;
  country_code: string;
  timezone_offset: number;
  ai_visual_consent: boolean;
  subscription_status: string;
  subscription_plan?: string;
  notification_prefs?: {
    daily_watering: boolean;
    streak_warning: boolean;
    family_activity: boolean;
    milestones: boolean;
  };
  is_demo_unlocked: boolean;
};

type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  user: StoredUser | null;
  currentTreeId: string | null;
  isHydrated: boolean;
  setHydrated: () => void;
  setSession: (input: {
    accessToken: string;
    refreshToken: string;
    user: StoredUser;
  }) => void;
  setAccessToken: (token: string | null) => void;
  setUser: (user: StoredUser | null) => void;
  setCurrentTreeId: (treeId: string | null) => void;
  clearSession: () => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      currentTreeId: null,
      isHydrated: false,
      setHydrated: () => set({ isHydrated: true }),
      setSession: ({ accessToken, refreshToken, user }) =>
        set({
          accessToken,
          refreshToken,
          user,
        }),
      setAccessToken: (accessToken) => set({ accessToken }),
      setUser: (user) => set({ user }),
      setCurrentTreeId: (currentTreeId) => set({ currentTreeId }),
      clearSession: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          currentTreeId: null,
        }),
    }),
    {
      name: "family-forest-auth",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
        currentTreeId: state.currentTreeId,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    },
  ),
);
