import { inviteContributorSchema } from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { ok } from "../lib/response.js";
import { AppError } from "../lib/errors.js";
import { getOwnedTree } from "../services/access.js";

export async function contributorRoutes(app: FastifyInstance) {
  app.post("/:treeId/invite", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string };
    const body = inviteContributorSchema.parse(request.body);
    await getOwnedTree(params.treeId, request.user!.id);

    const linkedProfile = await db.query(
      `SELECT id
       FROM profiles
       WHERE deleted_at IS NULL
         AND (
           LOWER(COALESCE(email, '')) = LOWER($1)
           OR COALESCE(phone, '') = $1
         )
       LIMIT 1`,
      [body.phone_or_email],
    );

    const result = await db.query(
      `INSERT INTO tree_contributors (tree_id, user_id, invited_by, phone_or_email, role, joined_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        params.treeId,
        linkedProfile.rows[0]?.id ?? null,
        request.user!.id,
        body.phone_or_email,
        body.role,
        linkedProfile.rowCount ? new Date().toISOString() : null,
      ],
    );

    return ok(result.rows[0]);
  });

  app.get("/:treeId/contributors", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string };
    await getOwnedTree(params.treeId, request.user!.id);
    const result = await db.query(
      `SELECT * FROM tree_contributors WHERE tree_id = $1 ORDER BY invited_at DESC`,
      [params.treeId],
    );
    return ok(result.rows);
  });

  app.delete("/:treeId/contributors/:id", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string; id: string };
    await getOwnedTree(params.treeId, request.user!.id);
    const result = await db.query(
      `DELETE FROM tree_contributors WHERE tree_id = $1 AND id = $2 RETURNING id`,
      [params.treeId, params.id],
    );

    if (!result.rowCount) {
      throw new AppError(404, "CONTRIBUTOR_NOT_FOUND", "Contributor not found.");
    }

    return ok({ deleted: true });
  });
}
