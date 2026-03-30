import {
  updateDeviceTokenSchema,
  updateNotificationPrefsSchema,
  updateProfileSchema,
} from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { ok } from "../lib/response.js";
import { serializeProfile } from "../services/profiles.js";
import { buildStorageKey, putPrivateObject } from "../services/storage.js";
import { AppError } from "../lib/errors.js";
import { rateLimit } from "../services/rateLimit.js";
import { validateUpload } from "../middleware/fileValidation.js";
const avatarMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
export async function profileRoutes(app: FastifyInstance) {
  app.patch(
    "/",
    {
      preHandler: [
        app.authenticate,
        rateLimit({
          key: (request) => `profile:update:${request.user!.id}`,
          limit: 30,
          windowSeconds: 60 * 60,
          code: "RATE_LIMITED",
          message: "Too many profile updates. Try again later.",
        }),
      ],
    },
    async (request) => {
      const body = updateProfileSchema.parse(request.body);
      const result = await db.query(
        `UPDATE profiles
         SET full_name = COALESCE($2, full_name),
             currency = COALESCE($3, currency),
             country_code = COALESCE($4, country_code),
             timezone_offset = COALESCE($5, timezone_offset),
             ai_visual_consent = COALESCE($6, ai_visual_consent)
         WHERE id = $1
         RETURNING *`,
        [
          request.user!.id,
          body.full_name ?? null,
          body.currency ?? null,
          body.country_code ?? null,
          body.timezone_offset ?? null,
          body.ai_visual_consent ?? null,
        ],
      );

      return ok(await serializeProfile(result.rows[0]));
    },
  );

  app.post(
    "/avatar",
    {
      preHandler: [
        app.authenticate,
        rateLimit({
          key: (request) => `profile:avatar:${request.user!.id}`,
          limit: 10,
          windowSeconds: 60 * 60 * 24,
          code: "RATE_LIMITED",
          message: "Daily avatar upload limit reached.",
        }),
      ],
    },
    async (request) => {
      const file = await request.file();
      if (!file) {
        throw new AppError(400, "AVATAR_REQUIRED", "Avatar file is required.");
      }

      if (!avatarMimeTypes.has(file.mimetype)) {
        throw new AppError(400, "INVALID_FILE_TYPE", "Only JPG, PNG, and WebP images are allowed.");
      }

      const buffer = await file.toBuffer();
      await validateUpload({
        userId: request.user!.id,
        bucket: "profile-avatars",
        mimeType: file.mimetype,
        sizeBytes: buffer.byteLength,
        fileType: "image",
      });

      const key = buildStorageKey(`profile-avatars/${request.user!.id}`, file.filename);
      await putPrivateObject({
        key,
        body: buffer,
        contentType: file.mimetype,
      });

      const result = await db.query(
        `UPDATE profiles
         SET avatar_storage_key = $2,
             avatar_url = NULL,
             avatar_uploaded_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [request.user!.id, key],
      );

      return ok(await serializeProfile(result.rows[0]));
    },
  );

  app.post(
    "/voice-sample",
    {
      preHandler: [
        app.authenticate,
        rateLimit({
          key: (request) => `profile:voice-sample:${request.user!.id}`,
          limit: 5,
          windowSeconds: 60 * 60 * 24,
          code: "RATE_LIMITED",
          message: "Daily voice sample upload limit reached.",
        }),
      ],
    },
    async (request) => {
      const file = await request.file();
      if (!file) {
        throw new AppError(400, "VOICE_SAMPLE_REQUIRED", "Voice sample file is required.");
      }

      const buffer = await file.toBuffer();
      await validateUpload({
        userId: request.user!.id,
        bucket: "voice-samples",
        mimeType: file.mimetype,
        sizeBytes: buffer.byteLength,
        fileType: "audio",
      });

      const key = buildStorageKey(`voice-samples/${request.user!.id}`, file.filename);
      await putPrivateObject({
        key,
        body: buffer,
        contentType: file.mimetype,
      });

      const result = await db.query(
        `UPDATE profiles
         SET voice_sample_url = $2
         WHERE id = $1
         RETURNING *`,
        [request.user!.id, key],
      );

      return ok(await serializeProfile(result.rows[0]));
    },
  );

  app.patch("/notifications", { preHandler: app.authenticate }, async (request) => {
    const body = updateNotificationPrefsSchema.parse(request.body);
    const result = await db.query(
      `UPDATE profiles
       SET notification_prefs = notification_prefs || $2::jsonb
       WHERE id = $1
       RETURNING *`,
      [request.user!.id, JSON.stringify(body)],
    );

    return ok(await serializeProfile(result.rows[0]));
  });

  app.patch("/device-token", { preHandler: app.authenticate }, async (request) => {
    const body = updateDeviceTokenSchema.parse(request.body);
    const result = await db.query(
      `UPDATE profiles
       SET device_push_token = $2,
           device_platform = $3
       WHERE id = $1
       RETURNING *`,
      [request.user!.id, body.token, body.platform],
    );

    return ok(await serializeProfile(result.rows[0]));
  });
}
