import { updateMediaPrivacySchema } from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { ok } from "../lib/response.js";
import { AppError } from "../lib/errors.js";
import { getTreeForUser } from "../services/access.js";

export async function mediaRoutes(app: FastifyInstance) {
  app.get("/:treeId/media", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string };
    const query = request.query as { privacy?: string };
    const tree = await getTreeForUser(params.treeId, request.user!.id, true);
    const requestedPrivacy = query.privacy ?? null;
    const visibilityFilter = tree.owner_id === request.user!.id ? requestedPrivacy : requestedPrivacy && requestedPrivacy !== "public" ? "__forbidden__" : "public";

    const result = await db.query(
      `SELECT *
       FROM generated_media
       WHERE tree_id = $1
         AND ($2::text IS NULL OR privacy = $2)
       ORDER BY created_at DESC`,
      [params.treeId, visibilityFilter === "__forbidden__" ? "private" : visibilityFilter],
    );

    return ok(
      visibilityFilter === "__forbidden__" ? [] : result.rows,
    );
  });

  app.patch("/media/:id/privacy", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { id: string };
    const body = updateMediaPrivacySchema.parse(request.body);

    const result = await db.query(
      `UPDATE generated_media gm
       SET privacy = $2
       FROM trees t
       WHERE gm.id = $1
         AND t.id = gm.tree_id
         AND t.owner_id = $3
       RETURNING gm.*`,
      [params.id, body.privacy, request.user!.id],
    );

    if (!result.rowCount) {
      throw new AppError(404, "MEDIA_NOT_FOUND", "Media item not found.");
    }

    return ok(result.rows[0]);
  });

  app.delete("/media/:id", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { id: string };
    const result = await db.query(
      `DELETE FROM generated_media gm
       USING trees t
       WHERE gm.id = $1
         AND t.id = gm.tree_id
         AND t.owner_id = $2
       RETURNING gm.id`,
      [params.id, request.user!.id],
    );

    if (!result.rowCount) {
      throw new AppError(404, "MEDIA_NOT_FOUND", "Media item not found.");
    }

    return ok({ deleted: true });
  });
}
