import { create } from "zustand";
import type { Species, TreeMode } from "../domain/types";

interface OnboardingDraft {
  mode: TreeMode;
  subject_name: string;
  nickname: string;
  dob: string;
  alive: boolean;
  species: Species;
  setMode: (mode: TreeMode) => void;
  setAbout: (fields: {
    subject_name: string;
    nickname: string;
    dob: string;
    alive: boolean;
  }) => void;
  setSpecies: (species: Species) => void;
  reset: () => void;
}

const INITIAL = {
  mode: "biography" as TreeMode,
  subject_name: "",
  nickname: "",
  dob: "",
  alive: true,
  species: "baobab" as Species,
};

export const useOnboardingStore = create<OnboardingDraft>((set) => ({
  ...INITIAL,
  setMode: (mode) => set({ mode }),
  setAbout: (fields) => set(fields),
  setSpecies: (species) => set({ species }),
  reset: () => set(INITIAL),
}));
