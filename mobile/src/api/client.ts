import { Platform } from "react-native";
import { useSessionStore } from "../stores/session";

const DEFAULT_API_BASE =
  Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_BASE
).replace(/\/+$/, "");

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

let refreshInFlight: Promise<string | null> | null = null;

/**
 * PRD v2.0 §7 — Single-flight refresh so concurrent 401s share one rotation promise
 * (server revokes all sessions on refresh token reuse).
 */
export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const store = useSessionStore.getState();
      const refresh = store.refreshToken;
      const device = await store.ensureDeviceId();

      if (!refresh) {
        await store.clearSession();
        return null;
      }

      try {
        const res = await fetch(resolveApiUrl("/api/auth/refresh"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh, device }),
        });

        if (!res.ok) {
          await store.clearSession();
          return null;
        }

        const data = (await res.json()) as {
          access?: string | null;
          refresh?: string | null;
        };
        if (!data.access) {
          await store.clearSession();
          return null;
        }
        await store.setTokens(data.access, data.refresh ?? refresh);
        return data.access;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export class MobileApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  allowRetry = true,
): Promise<T> {
  const token = useSessionStore.getState().accessToken;
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (init?.body && typeof init.body === "string" && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(resolveApiUrl(path), {
      ...init,
      headers,
    });
  } catch {
    throw new MobileApiError(0, "No connection. Check your network and try again.");
  }

  if (response.status === 401 && allowRetry && !path.startsWith("/api/auth/")) {
    const nextToken = await refreshAccessTokenSingleFlight();
    if (nextToken) {
      return apiFetch<T>(path, init, false);
    }
    throw new MobileApiError(401, "Session expired. Please sign in again.");
  }

  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new MobileApiError(
      response.status,
      typeof payload.error === "string" ? payload.error : "Request failed.",
    );
  }

  return payload as T;
}

/**
 * PRD v2.0 §6.2-5 & §6.3 — SSE chat client compatible with React Native fetch
 * (reads incremental chunks if ReadableStream is available, or parses full SSE text fallback).
 */
export async function streamTreeChat(
  treeId: string,
  body: { message: string; history: Array<{ role: "user" | "assistant"; content: string }> },
  onChunk: (text: string) => void,
): Promise<void> {
  const token = useSessionStore.getState().accessToken;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(resolveApiUrl(`/api/trees/${treeId}/chat`), {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  } catch {
    throw new MobileApiError(0, "No connection. Check your network and try again.");
  }

  if (response.status === 401) {
    const nextToken = await refreshAccessTokenSingleFlight();
    if (nextToken) {
      return streamTreeChat(treeId, body, onChunk);
    }
    throw new MobileApiError(401, "Session expired. Please sign in again.");
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new MobileApiError(
      response.status,
      typeof payload.error === "string" ? payload.error : "Chat failed.",
    );
  }

  const parseSseLines = (text: string) => {
    for (const rawLine of text.split("\n")) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return true;
      try {
        const parsed = JSON.parse(data) as { text?: string };
        if (parsed.text) onChunk(parsed.text);
      } catch {
        // Ignore partial frames
      }
    }
    return false;
  };

  const reader = response.body?.getReader?.();
  if (!reader) {
    const full = await response.text();
    parseSseLines(full);
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    if (parseSseLines(lines.join("\n"))) return;
  }
  if (buffer.trim()) parseSseLines(buffer);
}
