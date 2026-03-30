import { createStorySchema, updateStorySchema } from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { ok } from "../lib/response.js";
import { AppError } from "../lib/errors.js";
import { assertVersion, getTreeForUser } from "../services/access.js";
import { storyQueue } from "../queues.js";
import { recordWatering } from "../services/streaks.js";
import { rateLimit } from "../services/rateLimit.js";
import { buildStorageKey, getSignedObjectUrl, putPrivateObject } from "../services/storage.js";
import { validateUpload } from "../middleware/fileValidation.js";
import { transcribeAudio } from "../services/voice.js";

export async function storyRoutes(app: FastifyInstance) {
  app.post(
    "/:treeId/stories",
    {
      preHandler: [
        app.authenticate,
        rateLimit({
          key: (request) => `stories:create:${request.user!.id}`,
          limit: 50,
          windowSeconds: 60 * 60 * 24,
          code: "RATE_LIMITED",
          message: "Daily story limit reached.",
        }),
      ],
    },
    async (request) => {
    const params = request.params as { treeId: string };
    const isMultipart = request.isMultipart();
    const payload: Record<string, unknown> = {};

    if (isMultipart) {
      const uploadedPhotos: string[] = [];
      let uploadedVoiceUrl: string | null = null;

      for await (const part of request.parts()) {
        if (part.type === "file") {
          const buffer = await part.toBuffer();
          if (part.fieldname === "audio") {
            await validateUpload({
              userId: request.user!.id,
              bucket: "voice-notes",
              mimeType: part.mimetype,
              sizeBytes: buffer.byteLength,
              fileType: "audio",
            });
            const key = buildStorageKey(`voice-notes/${params.treeId}`, part.filename);
            await putPrivateObject({
              key,
              body: buffer,
              contentType: part.mimetype,
            });
            uploadedVoiceUrl = await getSignedObjectUrl(key);
            if (!payload.content_text) {
              payload.content_text = await transcribeAudio({
                buffer,
                filename: part.filename,
                contentType: part.mimetype,
              });
            }
          }

          if (part.fieldname === "photos" || part.fieldname === "photo") {
            await validateUpload({
              userId: request.user!.id,
              bucket: "story-photos",
              mimeType: part.mimetype,
              sizeBytes: buffer.byteLength,
              fileType: "image",
            });
            const key = buildStorageKey(`story-photos/${params.treeId}`, part.filename);
            await putPrivateObject({
              key,
              body: buffer,
              contentType: part.mimetype,
            });
            uploadedPhotos.push(await getSignedObjectUrl(key));
          }
        } else {
          payload[part.fieldname] = part.value;
        }
      }

      if (uploadedPhotos.length) {
        payload.photo_urls = uploadedPhotos;
      }

      if (uploadedVoiceUrl) {
        payload.voice_url = uploadedVoiceUrl;
      }
    } else {
      Object.assign(payload, request.body as Record<string, unknown>);
    }

    const body = createStorySchema.parse(payload);
    await getTreeForUser(params.treeId, request.user!.id, false);

    const result = await db.query(
      `INSERT INTO stories (
         tree_id, contributor_id, title, content_text, content_type, voice_url, photo_urls, processing_status, is_shadow, is_approved, memory_date
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', FALSE, TRUE, $8)
       RETURNING *`,
      [
        params.treeId,
        request.user!.id,
        body.title ?? null,
        body.content_text ?? null,
        body.content_type,
        body.voice_url ?? null,
        body.photo_urls ?? [],
        body.memory_date ?? null,
      ],
    );

    const story = result.rows[0];
    await recordWatering(params.treeId, request.user!.id);
    await storyQueue.add("process-story", {
      storyId: story.id,
      questionTag: body.question_tag,
    });

    return ok(story);
    },
  );

  app.get("/:treeId/stories", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string };
    const query = request.query as { category?: string; status?: string; contributor?: string };
    await getTreeForUser(params.treeId, request.user!.id, true);

    const result = await db.query(
      `SELECT *
       FROM stories
       WHERE tree_id = $1
         AND deleted_at IS NULL
         AND ($2::text IS NULL OR archive_category = $2)
         AND ($3::text IS NULL OR processing_status = $3)
         AND ($4::uuid IS NULL OR contributor_id = $4)
       ORDER BY created_at DESC`,
      [params.treeId, query.category ?? null, query.status ?? null, query.contributor ?? null],
    );

    return ok(result.rows);
  });

  app.get("/:treeId/stories/:id", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string; id: string };
    await getTreeForUser(params.treeId, request.user!.id, true);
    const result = await db.query(
      `SELECT * FROM stories WHERE id = $1 AND tree_id = $2 AND deleted_at IS NULL`,
      [params.id, params.treeId],
    );

    if (!result.rowCount) {
      throw new AppError(404, "STORY_NOT_FOUND", "Story not found.");
    }

    return ok(result.rows[0]);
  });

  app.patch("/:treeId/stories/:id", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string; id: string };
    const body = updateStorySchema.parse(request.body);
    await getTreeForUser(params.treeId, request.user!.id, false);
    const existing = await db.query(
      `SELECT * FROM stories WHERE id = $1 AND tree_id = $2 AND deleted_at IS NULL`,
      [params.id, params.treeId],
    );

    if (!existing.rowCount) {
      throw new AppError(404, "STORY_NOT_FOUND", "Story not found.");
    }

    assertVersion(body.version, existing.rows[0].version);

    const result = await db.query(
      `UPDATE stories
       SET title = COALESCE($3, title),
           content_text = COALESCE($4, content_text),
           photo_urls = COALESCE($5, photo_urls),
           voice_url = COALESCE($6, voice_url)
       WHERE id = $1 AND tree_id = $2
       RETURNING *`,
      [params.id, params.treeId, body.title ?? null, body.content_text ?? null, body.photo_urls ?? null, body.voice_url ?? null],
    );

    return ok(result.rows[0]);
  });

  app.delete("/:treeId/stories/:id", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string; id: string };
    await getTreeForUser(params.treeId, request.user!.id, false);
    await db.query(`UPDATE stories SET deleted_at = NOW() WHERE id = $1 AND tree_id = $2`, [params.id, params.treeId]);
    return ok({ deleted: true });
  });

  app.patch("/:treeId/stories/:id/shadow", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string; id: string };
    const body = request.body as { is_shadow?: boolean; shadow_reason?: string };
    await getTreeForUser(params.treeId, request.user!.id, false);
    const result = await db.query(
      `UPDATE stories
       SET is_shadow = COALESCE($3, is_shadow),
           shadow_reason = COALESCE($4, shadow_reason)
       WHERE id = $1 AND tree_id = $2
       RETURNING *`,
      [params.id, params.treeId, body.is_shadow ?? null, body.shadow_reason ?? null],
    );

    return ok(result.rows[0]);
  });
}
