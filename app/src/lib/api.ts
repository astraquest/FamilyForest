import { API_URL } from "./config";
import { useAuthStore } from "../stores/authStore";
import { getDeviceId } from "./device";

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken() {
  const { refreshToken, clearSession, setAccessToken } = useAuthStore.getState();
  if (!refreshToken) {
    clearSession();
    return null;
  }

  const deviceId = await getDeviceId();
  const response = await fetch(`${API_URL}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken, device_id: deviceId }),
  });

  const payload = await response.json();
  if (!response.ok || !payload.success) {
    clearSession();
    return null;
  }

  const nextToken = payload.data.access_token as string;
  setAccessToken(nextToken);
  return nextToken;
}

async function getFreshToken() {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

export async function apiRequest<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  const { accessToken } = useAuthStore.getState();
  const headers = new Headers(init?.headers);
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (!isFormData) {
    headers.set("Content-Type", "application/json");
  }

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
  });

  const payload = await response.json();

  if (response.status === 401 && retry) {
    const token = await getFreshToken();
    if (!token) {
      throw new Error("Session expired.");
    }

    return apiRequest<T>(path, init, false);
  }

  if (!response.ok || !payload.success) {
    throw new Error(payload.error?.message ?? "Request failed.");
  }

  return payload.data as T;
}
