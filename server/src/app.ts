import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { resolve } from "node:path";
import { verifyAccessToken } from "./lib/auth.js";
import { AppError } from "./lib/errors.js";
import { fail, ok } from "./lib/response.js";
import { authRoutes } from "./routes/auth.js";
import { treeRoutes } from "./routes/trees.js";
import { storyRoutes } from "./routes/stories.js";
import { promptRoutes } from "./routes/prompts.js";
import { chatRoutes } from "./routes/chat.js";
import { generateRoutes } from "./routes/generate.js";
import { mediaRoutes } from "./routes/media.js";
import { contributorRoutes } from "./routes/contributors.js";
import { profileRoutes } from "./routes/profile.js";
import { streakRoutes } from "./routes/streaks.js";
import { voiceRoutes } from "./routes/voice.js";
import { paymentRoutes } from "./routes/payments.js";
import { env } from "./config.js";
import { db } from "./db/index.js";
import { redis } from "./redis.js";
import { registry } from "./metrics.js";

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      redact: ["req.headers.authorization", "headers.authorization"],
    },
    bodyLimit: 2 * 1024 * 1024,
    trustProxy: env.TRUST_PROXY,
  });

  app.decorateRequest("user", null);
  app.decorate("authenticate", async (request, reply) => {
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      throw new AppError(401, "UNAUTHORIZED", "Missing bearer token.");
    }

    request.user = verifyAccessToken(authHeader.replace("Bearer ", ""));
    if (!request.user) {
      return reply.status(401).send(fail("UNAUTHORIZED", "Invalid bearer token."));
    }
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    global: true,
  });
  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin || env.allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin not allowed"), false);
    },
    credentials: false,
  });
  await app.register(multipart, {
    limits: {
      fileSize: 5 * 1024 * 1024,
      files: 1,
    },
  });
  await app.register(fastifyStatic, {
    root: resolve(process.cwd(), "public"),
    prefix: "/assets/",
  });

  app.addHook("onRequest", async (request) => {
    request.log = request.log.child({
      requestId: request.id,
      userId: request.user?.id,
    });
  });

  app.get("/health", async () => ok({ status: "ok" }));
  app.get("/ready", async (_request, reply) => {
    await db.query("SELECT 1");
    await redis.ping();
    return reply.send(ok({ status: "ready" }));
  });
  app.get("/metrics", async (_request, reply) => {
    reply.header("Content-Type", registry.contentType);
    return reply.send(await registry.metrics());
  });

  await app.register(authRoutes, { prefix: "/api/auth" });
  await app.register(treeRoutes, { prefix: "/api/trees" });
  await app.register(storyRoutes, { prefix: "/api/trees" });
  await app.register(promptRoutes, { prefix: "/api/trees" });
  await app.register(chatRoutes, { prefix: "/api/chat" });
  await app.register(generateRoutes, { prefix: "/api/generate" });
  await app.register(mediaRoutes, { prefix: "/api" });
  await app.register(contributorRoutes, { prefix: "/api/trees" });
  await app.register(profileRoutes, { prefix: "/api/profile" });
  await app.register(streakRoutes, { prefix: "/api/trees" });
  await app.register(voiceRoutes, { prefix: "/api/voice" });
  await app.register(paymentRoutes, { prefix: "/api/payments" });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send(fail(error.code, error.message, error.field));
    }

    request.log.error(error);
    return reply.status(500).send(fail("INTERNAL_ERROR", "Something went wrong."));
  });

  return app;
}
