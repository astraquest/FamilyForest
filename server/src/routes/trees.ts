import { createTreeSchema, updateTreeSchema } from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import { ok } from "../lib/response.js";
import { assertVersion, getOwnedTree, getTreeForUser } from "../services/access.js";

export async function treeRoutes(app: FastifyInstance) {
  app.get("/", { preHandler: app.authenticate }, async (request) => {
    const result = await db.query(
      `SELECT *
       FROM trees
       WHERE deleted_at IS NULL
         AND (owner_id = $1 OR is_public = TRUE)
       ORDER BY is_featured DESC, created_at ASC`,
      [request.user!.id],
    );

    return ok(result.rows);
  });

  app.get("/featured", { preHandler: app.authenticate }, async () => {
    const result = await db.query(
      `SELECT * FROM trees WHERE is_featured = TRUE AND is_public = TRUE AND deleted_at IS NULL ORDER BY subject_name ASC`,
    );
    return ok(result.rows);
  });

  app.get("/:id", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { id: string };
    return ok(await getTreeForUser(params.id, request.user!.id, true));
  });

  app.post("/", { preHandler: app.authenticate }, async (request) => {
    const body = createTreeSchema.parse(request.body);
    const result = await db.query(
      `INSERT INTO trees (
         owner_id, subject_name, subject_nickname, subject_dob, subject_birth_country, subject_current_country,
         subject_is_living, tree_mode, tree_species, is_public
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        request.user!.id,
        body.subject_name,
        body.subject_nickname ?? null,
        body.subject_dob ?? null,
        body.subject_birth_country ?? null,
        body.subject_current_country ?? null,
        body.subject_is_living,
        body.tree_mode,
        body.tree_species,
        body.is_public,
      ],
    );

    return ok(result.rows[0]);
  });

  app.patch("/:id", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { id: string };
    const body = updateTreeSchema.parse(request.body);
    const tree = await getOwnedTree(params.id, request.user!.id);
    assertVersion(body.version, tree.version);

    const result = await db.query(
      `UPDATE trees
       SET subject_name = COALESCE($3, subject_name),
           subject_nickname = COALESCE($4, subject_nickname),
           subject_birth_country = COALESCE($5, subject_birth_country),
           subject_current_country = COALESCE($6, subject_current_country),
           subject_is_living = COALESCE($7, subject_is_living),
           tree_species = COALESCE($8, tree_species),
           is_public = COALESCE($9, is_public)
       WHERE id = $1 AND owner_id = $2
       RETURNING *`,
      [
        params.id,
        request.user!.id,
        body.subject_name ?? null,
        body.subject_nickname ?? null,
        body.subject_birth_country ?? null,
        body.subject_current_country ?? null,
        body.subject_is_living ?? null,
        body.tree_species ?? null,
        body.is_public ?? null,
      ],
    );

    return ok(result.rows[0]);
  });

  app.delete("/:id", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { id: string };
    const tree = await getOwnedTree(params.id, request.user!.id);
    if (tree.is_featured) {
      throw new AppError(403, "FEATURED_TREE_LOCKED", "Featured demo trees cannot be deleted.");
    }

    await db.query(`UPDATE trees SET deleted_at = NOW() WHERE id = $1`, [params.id]);
    return ok({ deleted: true });
  });
}
