import express from "express";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { ApiError, store } from "./src/server/store";
import type { Category, Privacy, Species, TreeMode } from "./src/domain/types";

const app = express();
app.use(express.json({ limit: "15mb" }));
app.use("/api", (req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization,Content-Type");
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  next();
});

function parseCookies(req: express.Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k) result[k] = decodeURIComponent(v.join("="));
  }
  return result;
}

function setSessionCookies(res: express.Response, refresh: string, deviceId: string) {
  const opts = "Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000";
  res.setHeader("Set-Cookie", [
    `ff_refresh=${encodeURIComponent(refresh)}; ${opts}`,
    `ff_device=${encodeURIComponent(deviceId)}; ${opts}`,
  ]);
}

function clearSessionCookies(res: express.Response) {
  res.setHeader("Set-Cookie", [
    "ff_refresh=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
    "ff_device=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
  ]);
}

function getBearer(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  return auth.slice("Bearer ".length).trim();
}

function requireUser(req: express.Request) {
  const user = store.authenticateAccess(getBearer(req));
  if (!user) throw new ApiError(401, "Session expired. Please sign in.");
  return user;
}

function handleError(res: express.Response, err: unknown) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: "Something went wrong. Please try again." });
}

// Health
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// Auth (§6.1)
app.post("/api/auth/send-otp", (req, res) => {
  try {
    const result = store.sendOtp(String(req.body?.phone ?? ""));
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/auth/verify-otp", (req, res) => {
  try {
    const cookies = parseCookies(req);
    const device = String(req.body?.device || cookies.ff_device || `web-${Date.now()}`);
    const tokens = store.verifyOtp(
      String(req.body?.phone ?? ""),
      String(req.body?.code ?? ""),
      device,
    );
    setSessionCookies(res, tokens.refresh, device);
    res.json({ access: tokens.access, refresh: tokens.refresh, device });
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/auth/refresh", (req, res) => {
  try {
    const cookies = parseCookies(req);
    const refresh = String(req.body?.refresh || cookies.ff_refresh || "");
    const device = String(req.body?.device || cookies.ff_device || "");
    if (!refresh) {
      return res.json({ authenticated: false, access: null });
    }
    const tokens = store.refreshSession(refresh, device);
    setSessionCookies(res, tokens.refresh, device);
    res.json({
      authenticated: true,
      access: tokens.access,
      refresh: tokens.refresh,
      device,
    });
  } catch (err) {
    clearSessionCookies(res);
    handleError(res, err);
  }
});

app.post("/api/auth/logout", (req, res) => {
  const cookies = parseCookies(req);
  store.logout(getBearer(req), cookies.ff_refresh ?? req.body?.refresh);
  clearSessionCookies(res);
  res.json({ ok: true });
});

// Me & Profile (§6.1 + §6.2-1)
app.get("/api/me", (req, res) => {
  try {
    const user = requireUser(req);
    res.json(store.getMe(user.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.patch("/api/me", (req, res) => {
  try {
    const user = requireUser(req);
    const updated = store.updateMe(user.id, req.body ?? {});
    res.json(updated);
  } catch (err) {
    handleError(res, err);
  }
});

app.put("/api/me/device", (req, res) => {
  try {
    const user = requireUser(req);
    if (typeof req.body?.tz_offset === "number") {
      store.updateMe(user.id, { tz_offset: req.body.tz_offset });
    }
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/me/export", (req, res) => {
  try {
    const user = requireUser(req);
    res.json({ exported_at: new Date().toISOString(), archive: store.getMe(user.id) });
  } catch (err) {
    handleError(res, err);
  }
});

app.delete("/api/me", (req, res) => {
  try {
    const user = requireUser(req);
    store.deleteAccount(user.id);
    clearSessionCookies(res);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// Trees (§6.1)
app.post("/api/trees", (req, res) => {
  try {
    const user = requireUser(req);
    const tree = store.createTree(user.id, {
      subject_name: String(req.body?.subject_name ?? ""),
      nickname: req.body?.nickname ?? null,
      dob: req.body?.dob ?? null,
      species: (req.body?.species ?? "baobab") as Species,
      mode: (req.body?.mode ?? "biography") as TreeMode,
      alive: req.body?.alive !== false,
    });
    res.status(201).json(tree);
  } catch (err) {
    handleError(res, err);
  }
});

// Stories (§6.1 + §6.2-1)
app.post("/api/trees/:id/stories", (req, res) => {
  try {
    const user = requireUser(req);
    const result = store.createStory(user.id, req.params.id, {
      text: String(req.body?.text ?? ""),
      category: (req.body?.category ?? null) as Category | null,
      type: req.body?.type === "voice" ? "voice" : "text",
      photo_url: req.body?.photo_url,
      audio_url: req.body?.audio_url,
      prompt_id: req.body?.prompt_id ?? null,
    });
    res.status(201).json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.patch("/api/trees/:id/stories/:sid", (req, res) => {
  try {
    const user = requireUser(req);
    const story = store.updateStory(user.id, req.params.id, req.params.sid, {
      text: String(req.body?.text ?? ""),
      version: Number(req.body?.version ?? 0),
    });
    res.json(story);
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/trees/:id/stories/:sid/retry", (req, res) => {
  try {
    const user = requireUser(req);
    const story = store.retryStory(user.id, req.params.id, req.params.sid);
    res.json(story);
  } catch (err) {
    handleError(res, err);
  }
});

app.delete("/api/trees/:id/stories/:sid", (req, res) => {
  try {
    const user = requireUser(req);
    store.deleteStory(user.id, req.params.id, req.params.sid);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// Media Upload & Serving (§6.2-2)
app.post("/api/media/upload", (req, res) => {
  try {
    const user = requireUser(req);
    const { kind, mime, base64 } = req.body ?? {};
    const result = store.storeMedia(
      user.id,
      String(mime ?? ""),
      String(base64 ?? ""),
      String(kind ?? "photo"),
    );
    res.status(201).json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/media/files/:assetId", (req, res) => {
  const asset = store.getMediaAsset(req.params.assetId);
  if (!asset) {
    return res.status(404).json({ error: "Media file not found." });
  }
  res.setHeader("Content-Type", asset.mime);
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.send(asset.buffer);
});

// Invites & Members (§6.2-4)
app.post("/api/trees/:id/invites", (req, res) => {
  try {
    const user = requireUser(req);
    const result = store.createInvite(
      user.id,
      req.params.id,
      String(req.body?.contact ?? ""),
      req.body?.role === "viewer" ? "viewer" : "contributor",
    );
    res.status(201).json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/invites/:code", (req, res) => {
  try {
    res.json(store.previewInvite(req.params.code));
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/invites/:code/accept", (req, res) => {
  try {
    const user = requireUser(req);
    res.json(store.acceptInvite(user.id, req.params.code));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete("/api/trees/:id/members/:memberId", (req, res) => {
  try {
    const user = requireUser(req);
    store.removeMember(user.id, req.params.id, req.params.memberId);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// Chat SSE Streaming (§6.2-5 & §6.3)
app.post("/api/trees/:id/chat", async (req, res) => {
  try {
    const user = requireUser(req);
    const message = String(req.body?.message ?? "").trim();
    if (!message) throw new ApiError(400, "Enter a message to ask the avatar.");
    const reply = store.generateChatReply(user.id, req.params.id, message);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const words = reply.split(" ");
    for (let i = 0; i < words.length; i += 3) {
      const chunk = `${words.slice(i, i + 3).join(" ")}${i + 3 < words.length ? " " : ""}`;
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    handleError(res, err);
  }
});

// Generate & Creations (§6.2-7)
app.post("/api/trees/:id/generate", (req, res) => {
  try {
    const user = requireUser(req);
    const creation = store.createGeneration(user.id, req.params.id, {
      type: req.body?.type === "video" ? "video" : "audio",
      chapter: String(req.body?.chapter ?? "Full Life Story"),
      length:
        req.body?.length === "medium" || req.body?.length === "long"
          ? req.body.length
          : "short",
      privacy:
        req.body?.privacy === "private" || req.body?.privacy === "public"
          ? req.body.privacy
          : "family",
      idempotency_key: String(req.body?.idempotency_key || `${Date.now()}`),
    });
    res.status(202).json({ creation });
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/creations/:id", (req, res) => {
  try {
    const user = requireUser(req);
    res.json(store.getCreation(user.id, req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.patch("/api/creations/:id", (req, res) => {
  try {
    const user = requireUser(req);
    const privacy: Privacy =
      req.body?.privacy === "private" || req.body?.privacy === "public"
        ? req.body.privacy
        : "family";
    res.json(store.updateCreationPrivacy(user.id, req.params.id, privacy));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete("/api/creations/:id", (req, res) => {
  try {
    const user = requireUser(req);
    store.deleteCreation(user.id, req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve("dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Family Forest v2.0 listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
