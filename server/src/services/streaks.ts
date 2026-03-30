import { db } from "../db/index.js";

export async function recordWatering(treeId: string, userId: string) {
  const existing = await db.query(
    `SELECT current_streak_days, longest_streak_days, last_watered_at
     FROM streaks
     WHERE tree_id = $1 AND user_id = $2`,
    [treeId, userId],
  );

  if (!existing.rowCount) {
    await db.query(
      `INSERT INTO streaks (tree_id, user_id, current_streak_days, longest_streak_days, last_watered_at, total_waterings)
       VALUES ($1, $2, 1, 1, NOW(), 1)`,
      [treeId, userId],
    );
    return;
  }

  const row = existing.rows[0];
  const last = row.last_watered_at ? new Date(row.last_watered_at) : null;
  const today = new Date();

  let nextStreak = row.current_streak_days;

  if (!last) {
    nextStreak = 1;
  } else {
    const diffDays = Math.floor((today.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays >= 2) {
      nextStreak = 1;
    } else if (diffDays === 1) {
      nextStreak += 1;
    }
  }

  await db.query(
    `UPDATE streaks
     SET current_streak_days = $3,
         longest_streak_days = GREATEST(longest_streak_days, $3),
         last_watered_at = NOW(),
         total_waterings = total_waterings + 1
     WHERE tree_id = $1 AND user_id = $2`,
    [treeId, userId, nextStreak],
  );
}
