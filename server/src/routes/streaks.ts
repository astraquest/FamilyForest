import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { ok } from "../lib/response.js";
import { getTreeForUser } from "../services/access.js";
import { recordWatering } from "../services/streaks.js";

export async function streakRoutes(app: FastifyInstance) {
  app.get("/:treeId/streak", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string };
    await getTreeForUser(params.treeId, request.user!.id, true);
    const result = await db.query(
      `SELECT current_streak_days, longest_streak_days, last_watered_at, total_waterings
       FROM streaks
       WHERE tree_id = $1 AND user_id = $2`,
      [params.treeId, request.user!.id],
    );
    return ok(result.rows[0] ?? { current_streak_days: 0, longest_streak_days: 0, total_waterings: 0 });
  });

  app.post("/:treeId/water", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { treeId: string };
    await getTreeForUser(params.treeId, request.user!.id, false);
    await recordWatering(params.treeId, request.user!.id);
    return ok({ watered: true });
  });
}
