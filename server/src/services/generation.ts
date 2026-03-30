import { db } from "../db/index.js";
import { AppError } from "../lib/errors.js";

export async function checkGenerationLimit(userId: string, type: "audio" | "video") {
  const month = new Date().toISOString().slice(0, 7);

  const result = await db.query(
    `INSERT INTO generation_usage (user_id, type, month, count)
     VALUES ($1, $2, $3, 1)
     ON CONFLICT (user_id, type, month)
     DO UPDATE SET count = generation_usage.count + 1
     RETURNING count`,
    [userId, type, month],
  );

  const count = result.rows[0].count as number;

  if (count > 1) {
    await db.query(
      `UPDATE generation_usage
       SET count = count - 1
       WHERE user_id = $1 AND type = $2 AND month = $3`,
      [userId, type, month],
    );

    throw new AppError(409, "GENERATION_LIMIT_REACHED", `Monthly ${type} generation limit reached.`);
  }
}
