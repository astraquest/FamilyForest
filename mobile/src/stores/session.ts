import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { create } from "zustand";

const KEY_ACCESS = "ff_access_token";
const KEY_REFRESH = "ff_refresh_token";
const KEY_DEVICE = "ff_device_id";

interface SessionState {
  accessToken: string | null;
  refreshToken: string | null;
  deviceId: string | null;
  bootstrapped: boolean;
  setTokens: (access: string, refresh?: string | null) => Promise<void>;
  setBootstrapped: (value: boolean) => void;
  ensureDeviceId: () => Promise<string>;
  hydrate: () => Promise<{ access: string | null; refresh: string | null; deviceId: string }>;
  clearSession: () => Promise<void>;
}

/**
 * PRD v2.0 §2 & §7 — Tokens + persistent deviceId stored exclusively in expo-secure-store.
 */
export const useSessionStore = create<SessionState>((set, get) => ({
  accessToken: null,
  refreshToken: null,
  deviceId: null,
  bootstrapped: false,

  ensureDeviceId: async () => {
    const existing = get().deviceId;
    if (existing) return existing;
    let stored = await SecureStore.getItemAsync(KEY_DEVICE);
    if (!stored) {
      stored = Crypto.randomUUID();
      await SecureStore.setItemAsync(KEY_DEVICE, stored);
    }
    set({ deviceId: stored });
    return stored;
  },

  hydrate: async () => {
    const deviceId = await get().ensureDeviceId();
    const [access, refresh] = await Promise.all([
      SecureStore.getItemAsync(KEY_ACCESS),
      SecureStore.getItemAsync(KEY_REFRESH),
    ]);
    set({ accessToken: access, refreshToken: refresh, deviceId });
    return { access, refresh, deviceId };
  },

  setTokens: async (access, refresh) => {
    await SecureStore.setItemAsync(KEY_ACCESS, access);
    if (typeof refresh === "string" && refresh.length > 0) {
      await SecureStore.setItemAsync(KEY_REFRESH, refresh);
      set({ accessToken: access, refreshToken: refresh });
    } else {
      set({ accessToken: access });
    }
  },

  setBootstrapped: (bootstrapped) => set({ bootstrapped }),

  clearSession: async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(KEY_ACCESS),
      SecureStore.deleteItemAsync(KEY_REFRESH),
    ]);
    set({ accessToken: null, refreshToken: null });
  },
}));
