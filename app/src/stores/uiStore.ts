import { create } from "zustand";
import type { TreeSpecies } from "@family-forest/contracts";

type OnboardingDraft = {
  whoFor: "myself" | "someone_i_love" | "my_family";
  accountFullName: string;
  countryCode: string;
  timezoneOffset: string;
  avatarUri: string;
  aiVisualConsent: boolean;
  subjectName: string;
  nickname: string;
  birthCountry: string;
  currentCountry: string;
  isLiving: boolean;
  treeSpecies: TreeSpecies;
  firstMemory: string;
};

type UIState = {
  onboarding: OnboardingDraft;
  updateOnboarding: (patch: Partial<OnboardingDraft>) => void;
  resetOnboarding: () => void;
};

const initialOnboarding: OnboardingDraft = {
  whoFor: "someone_i_love",
  accountFullName: "",
  countryCode: "KE",
  timezoneOffset: "3",
  avatarUri: "",
  aiVisualConsent: false,
  subjectName: "",
  nickname: "",
  birthCountry: "Kenya",
  currentCountry: "Kenya",
  isLiving: true,
  treeSpecies: "baobab",
  firstMemory: "",
};

export const useUIStore = create<UIState>((set) => ({
  onboarding: initialOnboarding,
  updateOnboarding: (patch) =>
    set((state) => ({
      onboarding: {
        ...state.onboarding,
        ...patch,
      },
    })),
  resetOnboarding: () => set({ onboarding: initialOnboarding }),
}));
