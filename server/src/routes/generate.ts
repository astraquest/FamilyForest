import { generateRequestSchema } from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { mediaQueue } from "../queues.js";
import { ok } from "../lib/response.js";
import { checkGenerationLimit } from "../services/generation.js";
import { getTreeForUser } from "../services/access.js";
import { rateLimit } from "../services/rateLimit.js";
import { generationQueueCounter } from "../metrics.js";
import { isGrokImagineEnabled } from "../services/ai.js";
import { AppError } from "../lib/errors.js";

export async function generateRoutes(app: FastifyInstance) {
  app.post(
    "/",
    {
      preHandler: [
        app.authenticate,
        rateLimit({
          key: (request) => `generate:${request.user!.id}`,
          limit: 2,
          windowSeconds: 60 * 60 * 24,
          code: "RATE_LIMITED",
          message: "Daily generation request limit reached.",
        }),
      ],
    },
    async (request) => {
    const body = generateRequestSchema.parse(request.body);
    const tree = await getTreeForUser(body.treeId, request.user!.id, false);
    const profile = await db.query(`SELECT subscription_status FROM profiles WHERE id = $1`, [request.user!.id]);
    const priority = profile.rows[0]?.subscription_status === "active" ? 1 : 5;

    if (body.type === "video" && !isGrokImagineEnabled()) {
      throw new AppError(503, "VIDEO_PROVIDER_DISABLED", "Video generation is not enabled yet.");
    }

    await checkGenerationLimit(request.user!.id, body.type);
    generationQueueCounter.inc();

    const created = await db.query(
      `INSERT INTO generated_media (
         tree_id, created_by, type, title, chapter, length, privacy, status, source_provider, source_status, provenance
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'queued', $8, $9, $10::jsonb)
       RETURNING *`,
      [
        body.treeId,
        request.user!.id,
        body.type,
        `${tree.subject_name} ${body.type === "audio" ? "audiobook" : "memory film"}`,
        body.chapter,
        body.length,
        body.privacy,
        body.type === "video" ? "aurora" : "elevenlabs",
        "pending",
        JSON.stringify({
          model: body.type === "video" ? "aurora" : "eleven_turbo_v2_5",
          requested_by: request.user!.id,
          source_avatar_required: false,
        }),
      ],
    );

    const media = created.rows[0];
    const job = await mediaQueue.add(
      "generate-media",
      {
        mediaId: media.id,
        userId: request.user!.id,
        type: body.type,
        treeId: body.treeId,
        chapter: body.chapter,
        length: body.length,
        title: media.title,
      },
      { priority },
    );

    await db.query(`UPDATE generated_media SET job_id = $2 WHERE id = $1`, [media.id, job.id]);
    return ok({ job_id: String(job.id), media_id: media.id });
    },
  );

  app.get("/:jobId/status", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { jobId: string };
    const result = await db.query(
      `SELECT id, status, file_url FROM generated_media WHERE job_id = $1`,
      [params.jobId],
    );

    if (!result.rowCount) {
      return ok({ status: "missing", progress: 0 });
    }

    const row = result.rows[0];
    const progress = row.status === "queued" ? 20 : row.status === "processing" ? 70 : row.status === "completed" ? 100 : 0;

    return ok({
      status: row.status,
      progress,
      result_url: row.file_url,
    });
  });
}
