import { useSessionStore } from "../stores/session";

let refreshInFlight: Promise<string | null> | null = null;

/**
 * PRD v2.0 §7 — Single-flight refresh so concurrent 401s await the same rotation promise.
 */
export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!res.ok) {
          useSessionStore.getState().clearSession();
          return null;
        }
        const data = (await res.json()) as { access?: string };
        if (!data.access) {
          useSessionStore.getState().clearSession();
          return null;
        }
        useSessionStore.getState().setAccessToken(data.access);
        return data.access;
      } catch {
        useSessionStore.getState().clearSession();
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export class ClientApiError extends Error {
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
  const headers = new Headers(init?.headers);
  if (init?.body && typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers,
      credentials: "same-origin",
    });
  } catch {
    throw new ClientApiError(0, "No connection. Check your network and try again.");
  }

  if (response.status === 401 && allowRetry && !path.startsWith("/api/auth/")) {
    const nextToken = await refreshAccessTokenSingleFlight();
    if (nextToken) {
      return apiFetch<T>(path, init, false);
    }
    throw new ClientApiError(401, "Session expired. Please sign in again.");
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ClientApiError(
      response.status,
      typeof payload?.error === "string" ? payload.error : "Request failed.",
    );
  }

  return payload as T;
}

export async function streamTreeChat(
  treeId: string,
  body: { message: string; history: Array<{ role: "user" | "assistant"; content: string }> },
  onChunk: (text: string) => void,
): Promise<void> {
  const token = useSessionStore.getState().accessToken;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`/api/trees/${treeId}/chat`, {
    method: "POST",
    credentials: "same-origin",
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new ClientApiError(
      response.status,
      typeof payload?.error === "string" ? payload.error : "Chat failed.",
    );
  }

  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const parsed = JSON.parse(data) as { text?: string };
        if (parsed.text) onChunk(parsed.text);
      } catch {
        // Ignore partial frames
      }
    }
  }
}
