import { db } from "../db/index.js";
import { AppError } from "../lib/errors.js";

export async function getTreeForUser(treeId: string, userId: string, allowPublic = true) {
  const result = await db.query(
    `SELECT t.*
     FROM trees t
     WHERE t.id = $1
       AND t.deleted_at IS NULL
       AND (
         t.owner_id = $2
         OR ($3 = TRUE AND t.is_public = TRUE)
         OR EXISTS (
           SELECT 1
           FROM tree_contributors tc
           WHERE tc.tree_id = t.id
             AND tc.user_id = $2
         )
       )`,
    [treeId, userId, allowPublic],
  );

  if (!result.rowCount) {
    throw new AppError(404, "TREE_NOT_FOUND", "Tree not found.");
  }

  return result.rows[0];
}

export async function getOwnedTree(treeId: string, userId: string) {
  const result = await db.query(
    `SELECT * FROM trees WHERE id = $1 AND owner_id = $2 AND deleted_at IS NULL`,
    [treeId, userId],
  );

  if (!result.rowCount) {
    throw new AppError(404, "TREE_NOT_FOUND", "Tree not found.");
  }

  return result.rows[0];
}

export function assertVersion(expected: number, actual: number) {
  if (expected !== actual) {
    throw new AppError(409, "VERSION_CONFLICT", "This record changed since it was last loaded.");
  }
}
