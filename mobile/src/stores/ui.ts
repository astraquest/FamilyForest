import { create } from "zustand";
import type { Category, CelebrationEvent } from "../domain/types";

interface ToastMessage {
  tone: "error" | "success" | "info";
  message: string;
}

interface UiState {
  celebrationQueue: CelebrationEvent[];
  seenCelebrationIds: string[];
  toast: ToastMessage | null;
  profileSheetOpen: boolean;
  archiveFilter: "All" | Category;
  pendingInviteCode: string | null;
  onboardingActive: boolean;
  enqueueCelebrations: (events: CelebrationEvent[]) => void;
  dismissCelebration: () => void;
  showToast: (message: string, tone?: "error" | "success" | "info") => void;
  clearToast: () => void;
  setProfileSheetOpen: (open: boolean) => void;
  setArchiveFilter: (cat: "All" | Category) => void;
  setPendingInviteCode: (code: string | null) => void;
  setOnboardingActive: (active: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  celebrationQueue: [],
  seenCelebrationIds: [],
  toast: null,
  profileSheetOpen: false,
  archiveFilter: "All",
  pendingInviteCode: null,
  onboardingActive: false,

  enqueueCelebrations: (events) =>
    set((state) => {
      const seen = new Set(state.seenCelebrationIds);
      const fresh = events.filter((e) => !seen.has(e.id));
      if (fresh.length === 0) return state;
      return {
        celebrationQueue: [...state.celebrationQueue, ...fresh],
        seenCelebrationIds: [...state.seenCelebrationIds, ...fresh.map((e) => e.id)],
      };
    }),

  dismissCelebration: () =>
    set((state) => ({
      celebrationQueue: state.celebrationQueue.slice(1),
    })),

  showToast: (message, tone = "info") => set({ toast: { tone, message } }),
  clearToast: () => set({ toast: null }),
  setProfileSheetOpen: (profileSheetOpen) => set({ profileSheetOpen }),
  setArchiveFilter: (archiveFilter) => set({ archiveFilter }),
  setPendingInviteCode: (pendingInviteCode) => set({ pendingInviteCode }),
  setOnboardingActive: (onboardingActive) => set({ onboardingActive }),
}));
