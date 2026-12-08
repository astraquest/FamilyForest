import { create } from "zustand";

interface SessionState {
  accessToken: string | null;
  bootstrapped: boolean;
  setAccessToken: (token: string | null) => void;
  setBootstrapped: (value: boolean) => void;
  clearSession: () => void;
}

/**
 * PRD v2.0 §7 & §15 — Access token stays in memory only (no localStorage).
 * Session persistence uses HttpOnly rotating refresh cookies managed by the server.
 */
export const useSessionStore = create<SessionState>((set) => ({
  accessToken: null,
  bootstrapped: false,
  setAccessToken: (accessToken) => set({ accessToken }),
  setBootstrapped: (bootstrapped) => set({ bootstrapped }),
  clearSession: () => set({ accessToken: null }),
}));
