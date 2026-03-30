import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { db } from "./index.js";

const migrationsDir = resolve(process.cwd(), "src", "db", "migrations");

async function ensureMigrationTable() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function run() {
  await ensureMigrationTable();
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();

  for (const file of files) {
    const alreadyApplied = await db.query(`SELECT 1 FROM schema_migrations WHERE id = $1`, [file]);
    if (alreadyApplied.rowCount) {
      continue;
    }

    const sql = await readFile(resolve(migrationsDir, file), "utf8");
    await db.query("BEGIN");

    try {
      await db.query(sql);
      await db.query(`INSERT INTO schema_migrations (id) VALUES ($1)`, [file]);
      await db.query("COMMIT");
      console.log(`Applied migration ${file}`);
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    }
  }

  await db.end();
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
