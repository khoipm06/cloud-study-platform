import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { postgresDatabase } from "../lib/aws/postgres";

const database = postgresDatabase(),
  client = await database.pool.connect();
const folder = fileURLToPath(
  new URL("../db/postgres/migrations/", import.meta.url),
);
try {
  await client.query("SELECT pg_advisory_lock(401607)");
  const exists = await client.query(
    "SELECT to_regclass('drizzle.__drizzle_migrations') present",
  );
  if (exists.rows[0].present) {
    const applied = await client.query(
      "SELECT hash,created_at FROM drizzle.__drizzle_migrations ORDER BY created_at",
    );
    const files = readMigrationFiles({ migrationsFolder: folder });
    for (const row of applied.rows) {
      if (
        !files.some(
          (file) =>
            file.folderMillis === Number(row.created_at) &&
            file.hash === row.hash,
        )
      )
        throw Error("Applied migration checksum mismatch");
    }
  }
  await migrate(drizzle(client), { migrationsFolder: folder });
  console.log("PostgreSQL migrations are current.");
} finally {
  await client.query("SELECT pg_advisory_unlock(401607)");
  client.release();
  await database.pool.end();
}
