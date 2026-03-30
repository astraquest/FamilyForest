import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { ok } from "../lib/response.js";
import { getTreeForUser } from "../services/access.js";
import { generatePrompt, leastCoveredCategory } from "../services/prompts.js";

const categoryToTreePart: Record<string, string> = {
  Childhood: "roots",
  Career: "trunk",
  Faith: "crown",
  Community: "bark",
  Hobbies: "leaves",
  Legacy: "fruits",
  Family: "branches",
  Wisdom: "crown",
};

export async function promptRoutes(app: FastifyInstance) {
  app.get("/:treeId/prompt/today", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string };
    const tree = await getTreeForUser(params.treeId, request.user!.id, true);

    const existing = await db.query(
      `SELECT id, question_text, archive_category, created_at
       FROM ai_prompts
       WHERE tree_id = $1
         AND answered = FALSE
       ORDER BY created_at DESC
       LIMIT 1`,
      [params.treeId],
    );

    if (existing.rowCount) {
      return ok(existing.rows[0]);
    }

    const countsResult = await db.query(
      `SELECT archive_category, COUNT(*)::int AS count
       FROM stories
       WHERE tree_id = $1
         AND deleted_at IS NULL
         AND processing_status = 'complete'
       GROUP BY archive_category`,
      [params.treeId],
    );

    const counts = Object.fromEntries(
      countsResult.rows.map((row) => [row.archive_category, Number(row.count)]),
    );
    const category = leastCoveredCategory(counts);

    const created = await db.query(
      `INSERT INTO ai_prompts (tree_id, question_text, archive_category, tree_part_target)
       VALUES ($1, $2, $3, $4)
       RETURNING id, question_text, archive_category, created_at`,
      [params.treeId, await generatePrompt(category, tree.subject_name), category, categoryToTreePart[category]],
    );

    return ok(created.rows[0]);
  });

  app.post("/:treeId/prompt/:id/answer", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string; id: string };
    const body = request.body as { story_id?: string };
    await getTreeForUser(params.treeId, request.user!.id, false);

    await db.query(
      `UPDATE ai_prompts
       SET answered = TRUE,
           answered_at = NOW(),
           story_id = COALESCE($3, story_id)
       WHERE id = $1 AND tree_id = $2`,
      [params.id, params.treeId, body.story_id ?? null],
    );

    return ok({ answered: true });
  });
}
